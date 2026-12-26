const mongoose = require('mongoose');
const crypto = require('crypto');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Notification = require('../models/Notification');
const InventoryAlert = require('../models/InventoryAlert');
const AutomationLog = require('../models/AutomationLog');
const { env } = require('../config/env');
const { areTransactionsSupported } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { validatePhone, sanitizePositiveInt } = require('../middleware/validate');
const {
  logAutomationEvent,
  syncLowStockAlert,
  recordOrderCreatedAutomation,
  recordOrderStatusChangeAutomation,
} = require('./automationService');

const defaultModels = { Product, Order, Notification, InventoryAlert, AutomationLog };

function calculateOrderTotals(items, config = env) {
  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
  const deliveryFee = subtotal >= config.freeDeliveryThreshold ? 0 : config.deliveryFee;
  const total = subtotal + deliveryFee;
  return { subtotal, deliveryFee, total };
}

function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `SK-${datePart}-${rand}`;
}

function aggregateRequestedItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new AppError('Your cart is empty. Add at least one product before checkout.', 400, 'EMPTY_CART');
  }

  // Group duplicate product+size lines, and track total quantity per product ID
  const byLine = new Map();
  for (const item of rawItems) {
    const productId = String(item.productId || item.product || '').trim();
    if (!productId) {
      throw new AppError('Each cart item must reference a product.', 400, 'INVALID_ITEM');
    }
    const quantity = sanitizePositiveInt(item.quantity, 0, 50);
    if (quantity < 1) {
      throw new AppError('Item quantity must be a positive integer.', 400, 'INVALID_QUANTITY');
    }
    const size = String(item.size || 'M').trim().slice(0, 20);
    const key = `${productId}::${size}`;
    const existing = byLine.get(key);
    if (existing) {
      existing.quantity += quantity;
    } else {
      byLine.set(key, { productId, size, quantity });
    }
  }
  return Array.from(byLine.values());
}

function validateCustomerInfo(customerInfo) {
  const name = String(customerInfo?.name || '').trim();
  const phone = String(customerInfo?.phone || '').trim();
  const address = String(customerInfo?.address || '').trim();

  if (name.length < 2) {
    throw new AppError('Please enter your full name (at least 2 characters).', 400, 'INVALID_NAME');
  }
  if (!validatePhone(phone)) {
    throw new AppError('Please enter a valid phone number (10 to 15 digits).', 400, 'INVALID_PHONE');
  }
  if (address.length < 10) {
    throw new AppError('Please enter a complete delivery address (at least 10 characters).', 400, 'INVALID_ADDRESS');
  }

  return { name, phone, address };
}

function validatePaymentMethod(paymentMethod) {
  const allowed = Order.PAYMENT_METHODS || ['COD', 'DEMO_CARD', 'DEMO_UPI'];
  const normalized = String(paymentMethod || 'COD').trim().toUpperCase();
  if (!allowed.includes(normalized)) {
    throw new AppError(`Invalid payment method. Choose one of: ${allowed.join(', ')}.`, 400, 'INVALID_PAYMENT');
  }
  return normalized;
}

/**
 * Core order creation logic.
 * Uses a MongoDB session/transaction when supported, otherwise uses atomic conditional
 * stock decrements with compensating rollback on failure.
 */
async function createOrder(
  { user, items, customerInfo, paymentMethod = 'COD', idempotencyKey },
  {
    models = defaultModels,
    useTransactions = areTransactionsSupported(),
    config = env,
  } = {}
) {
  const cleanCustomer = validateCustomerInfo(customerInfo);
  const cleanPayment = validatePaymentMethod(paymentMethod);
  const requestedLines = aggregateRequestedItems(items);
  const cleanKey = idempotencyKey ? String(idempotencyKey).trim().slice(0, 120) : undefined;

  // Duplicate submission check using idempotency key
  if (cleanKey) {
    const existingOrder = await models.Order.findOne({ idempotencyKey: cleanKey });
    if (existingOrder) {
      if (String(existingOrder.user) !== String(user._id)) {
        throw new AppError('Duplicate order reference conflict.', 409, 'IDEMPOTENCY_CONFLICT');
      }
      await logAutomationEvent(
        {
          eventType: 'ORDER_DUPLICATE_PREVENTED',
          outcome: 'skipped',
          summary: `Prevented duplicate submission for order ${existingOrder.orderNumber}. Returned existing order without extra stock decrement.`,
          details: { idempotencyKey: cleanKey },
          relatedOrder: existingOrder._id,
          orderNumber: existingOrder.orderNumber,
        },
        { models }
      );
      return { order: existingOrder, duplicate: true };
    }
  }

  const execute = async (session) => {
    // 1. Validate total required stock per product using authoritative server DB data
    const totalByProduct = new Map();
    for (const line of requestedLines) {
      totalByProduct.set(line.productId, (totalByProduct.get(line.productId) || 0) + line.quantity);
    }

    const productIds = Array.from(totalByProduct.keys());
    const dbProducts = await models.Product.find(
      { _id: { $in: productIds } },
      null,
      session ? { session } : {}
    );
    const productMap = new Map(dbProducts.map((p) => [String(p._id), p]));

    for (const [pid, qty] of totalByProduct.entries()) {
      const product = productMap.get(pid);
      if (!product || product.active === false) {
        throw new AppError('One or more items in your cart are no longer available.', 404, 'PRODUCT_UNAVAILABLE');
      }
      if (product.stock < qty) {
        await logAutomationEvent(
          {
            eventType: 'ORDER_STOCK_INSUFFICIENT',
            outcome: 'failed',
            summary: `Blocked order for "${product.name}" — requested ${qty}, available ${product.stock}.`,
            details: { requested: qty, available: product.stock },
            relatedProduct: product._id,
            productName: product.name,
          },
          { models }
        );
        throw new AppError(
          `Insufficient stock for "${product.name}". Only ${product.stock} unit(s) available.`,
          409,
          'INSUFFICIENT_STOCK',
          { productId: pid, productName: product.name, available: product.stock, requested: qty }
        );
      }
    }

    // 2. Atomically decrement stock for each product (prevents overselling under concurrency)
    const decremented = [];
    try {
      for (const [pid, qty] of totalByProduct.entries()) {
        const updated = await models.Product.findOneAndUpdate(
          { _id: pid, active: true, stock: { $gte: qty } },
          { $inc: { stock: -qty } },
          session ? { new: true, session } : { new: true }
        );

        if (!updated) {
          const current = productMap.get(pid);
          throw new AppError(
            `Insufficient stock for "${current ? current.name : 'product'}". Please refresh your cart.`,
            409,
            'INSUFFICIENT_STOCK'
          );
        }

        decremented.push({
          product: updated,
          quantity: qty,
          previousStock: updated.stock + qty,
        });
      }
    } catch (err) {
      // Compensating rollback when running without a multi-document transaction
      if (!session && decremented.length > 0) {
        for (const entry of decremented) {
          await models.Product.findOneAndUpdate(
            { _id: entry.product._id },
            { $inc: { stock: entry.quantity } },
            { new: true }
          );
        }
      }
      throw err;
    }

    // 3. Build authoritative order items & totals using ONLY server DB prices
    const orderItems = requestedLines.map((line) => {
      const product = productMap.get(line.productId);
      const price = Number(product.price);
      return {
        product: product._id,
        name: product.name,
        sku: product.sku || '',
        image: product.image || '',
        category: product.category || '',
        size: line.size,
        price,
        quantity: line.quantity,
        lineTotal: price * line.quantity,
      };
    });

    const { subtotal, deliveryFee, total } = calculateOrderTotals(orderItems, config);
    const orderDoc = {
      orderNumber: generateOrderNumber(),
      user: user._id,
      customerInfo: cleanCustomer,
      items: orderItems,
      subtotal,
      deliveryFee,
      total,
      paymentMethod: cleanPayment,
      paymentStatus: cleanPayment === 'COD' ? 'Pending (COD)' : 'Demo Paid',
      status: 'Pending',
      stockRestored: false,
      ...(cleanKey ? { idempotencyKey: cleanKey } : {}),
      statusHistory: [
        {
          status: 'Pending',
          note: 'Order placed and validated on server.',
          changedBy: user._id,
          changedAt: new Date(),
        },
      ],
    };

    let order;
    try {
      if (session) {
        const [created] = await models.Order.create([orderDoc], { session });
        order = created;
      } else {
        order = await models.Order.create(orderDoc);
      }
    } catch (err) {
      // Roll back standalone decrements if order creation fails
      if (!session && decremented.length > 0) {
        for (const entry of decremented) {
          await models.Product.findOneAndUpdate(
            { _id: entry.product._id },
            { $inc: { stock: entry.quantity } },
            { new: true }
          );
        }
      }
      throw err;
    }

    // 4. Record validation, stock, alert, and notification automation events
    await logAutomationEvent(
      {
        eventType: 'ORDER_VALIDATED',
        outcome: 'success',
        summary: `Validated server-side prices and stock for ${order.orderNumber} (subtotal ₹${subtotal}, delivery ₹${deliveryFee}, total ₹${total}).`,
        details: {
          subtotal,
          deliveryFee,
          total,
          mode: session ? 'mongodb_transaction' : 'atomic_conditional_update',
        },
        relatedOrder: order._id,
        orderNumber: order.orderNumber,
      },
      { session, models }
    );

    await recordOrderCreatedAutomation(order, user._id, decremented, {
      session,
      models,
      threshold: config.lowStockThreshold,
    });

    return { order, duplicate: false };
  };

  if (useTransactions && typeof mongoose.startSession === 'function') {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await execute(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  return execute(null);
}

/**
 * Update an order's status.
 * If transitioning to 'Cancelled', atomically flip stockRestored: false -> true
 * so inventory is restored EXACTLY ONCE even under repeated or concurrent cancel requests.
 */
async function updateOrderStatus(
  { orderId, newStatus, actorUser, note = '' },
  {
    models = defaultModels,
    useTransactions = areTransactionsSupported(),
    config = env,
  } = {}
) {
  const validStatuses = Order.ORDER_STATUSES || [
    'Pending',
    'Processing',
    'Shipped',
    'Delivered',
    'Cancelled',
  ];
  if (!validStatuses.includes(newStatus)) {
    throw new AppError(`Invalid order status. Must be one of: ${validStatuses.join(', ')}.`, 400, 'INVALID_STATUS');
  }

  const execute = async (session) => {
    const queryOpts = session ? { session } : {};
    const existing = await models.Order.findById(orderId, null, queryOpts);
    if (!existing) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }

    const previousStatus = existing.status;

    // Customer self-cancellation guard
    if (actorUser && actorUser.role !== 'admin') {
      if (String(existing.user) !== String(actorUser._id)) {
        throw new AppError('You do not have permission to modify this order.', 403, 'FORBIDDEN');
      }
      if (newStatus !== 'Cancelled') {
        throw new AppError('Only admins can change order status beyond cancellation.', 403, 'FORBIDDEN');
      }
      if (!['Pending', 'Processing'].includes(existing.status)) {
        throw new AppError(
          `Orders in "${existing.status}" status cannot be cancelled by the customer.`,
          409,
          'CANNOT_CANCEL'
        );
      }
    }

    if (previousStatus === newStatus) {
      if (newStatus === 'Cancelled') {
        await logAutomationEvent(
          {
            eventType: 'STOCK_RESTORE_SKIPPED_DUPLICATE',
            outcome: 'skipped',
            summary: `Order ${existing.orderNumber} was already Cancelled; stock restore skipped to prevent double-restocking.`,
            details: { stockRestored: existing.stockRestored },
            relatedOrder: existing._id,
            orderNumber: existing.orderNumber,
          },
          { session, models }
        );
      }
      return { order: existing, stockRestoredNow: false, changed: false };
    }

    // Handling cancellation with EXACTLY-ONCE restocking
    if (newStatus === 'Cancelled') {
      const updatedOrder = await models.Order.findOneAndUpdate(
        {
          _id: orderId,
          status: { $ne: 'Cancelled' },
          stockRestored: false,
        },
        {
          $set: { status: 'Cancelled', stockRestored: true },
          $push: {
            statusHistory: {
              status: 'Cancelled',
              note: note || `Cancelled by ${actorUser?.role === 'admin' ? 'admin' : 'customer'}. Stock restored.`,
              changedBy: actorUser ? actorUser._id : null,
              changedAt: new Date(),
            },
          },
        },
        session ? { new: true, session } : { new: true }
      );

      if (!updatedOrder) {
        // Another request already cancelled and restored stock
        const latest = await models.Order.findById(orderId, null, queryOpts);
        await logAutomationEvent(
          {
            eventType: 'STOCK_RESTORE_SKIPPED_DUPLICATE',
            outcome: 'skipped',
            summary: `Skipped duplicate stock restore for already-cancelled order ${latest?.orderNumber || orderId}.`,
            relatedOrder: latest?._id || null,
            orderNumber: latest?.orderNumber || '',
          },
          { session, models }
        );
        return { order: latest, stockRestoredNow: false, changed: false };
      }

      // Restore stock per product ID (aggregate in case multiple sizes of same product exist)
      const restoreByProduct = new Map();
      for (const item of updatedOrder.items) {
        const pid = String(item.product);
        restoreByProduct.set(pid, (restoreByProduct.get(pid) || 0) + Number(item.quantity));
      }

      for (const [pid, qty] of restoreByProduct.entries()) {
        const restoredProduct = await models.Product.findOneAndUpdate(
          { _id: pid },
          { $inc: { stock: qty } },
          session ? { new: true, session } : { new: true }
        );
        if (restoredProduct) {
          await logAutomationEvent(
            {
              eventType: 'STOCK_RESTORED',
              outcome: 'success',
              summary: `Restored ${qty} unit(s) of "${restoredProduct.name}" from cancelled order ${updatedOrder.orderNumber} (now ${restoredProduct.stock}).`,
              details: {
                restoredQuantity: qty,
                newStock: restoredProduct.stock,
              },
              relatedOrder: updatedOrder._id,
              orderNumber: updatedOrder.orderNumber,
              relatedProduct: restoredProduct._id,
              productName: restoredProduct.name,
            },
            { session, models }
          );

          await syncLowStockAlert(restoredProduct, {
            session,
            models,
            threshold: config.lowStockThreshold,
            relatedOrder: updatedOrder._id,
            orderNumber: updatedOrder.orderNumber,
            reason: `Order ${updatedOrder.orderNumber} cancelled (stock restored)`,
          });
        }
      }

      await recordOrderStatusChangeAutomation(updatedOrder, previousStatus, 'Cancelled', {
        session,
        models,
        note: note || 'Stock has been automatically restored to inventory.',
      });

      return { order: updatedOrder, stockRestoredNow: true, changed: true };
    }

    // Standard non-cancellation status update
    existing.status = newStatus;
    existing.statusHistory.push({
      status: newStatus,
      note: note || `Status updated by admin to ${newStatus}.`,
      changedBy: actorUser ? actorUser._id : null,
      changedAt: new Date(),
    });
    await existing.save(queryOpts);

    await recordOrderStatusChangeAutomation(existing, previousStatus, newStatus, {
      session,
      models,
      note,
    });

    return { order: existing, stockRestoredNow: false, changed: true };
  };

  if (useTransactions && typeof mongoose.startSession === 'function') {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await execute(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  return execute(null);
}

module.exports = {
  calculateOrderTotals,
  aggregateRequestedItems,
  createOrder,
  updateOrderStatus,
};
