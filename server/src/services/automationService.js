const Notification = require('../models/Notification');
const InventoryAlert = require('../models/InventoryAlert');
const AutomationLog = require('../models/AutomationLog');
const { env } = require('../config/env');

const defaultModels = { Notification, InventoryAlert, AutomationLog };

function withSession(queryOptions, session) {
  return session ? { ...queryOptions, session } : queryOptions;
}

async function logAutomationEvent(
  {
    eventType,
    outcome = 'success',
    summary,
    details = {},
    relatedOrder = null,
    orderNumber = '',
    relatedProduct = null,
    productName = '',
  },
  { session = null, models = defaultModels } = {}
) {
  const doc = {
    eventType,
    outcome,
    summary,
    details,
    relatedOrder,
    orderNumber,
    relatedProduct,
    productName,
    timestamp: new Date(),
  };

  if (session) {
    const [created] = await models.AutomationLog.create([doc], { session });
    return created;
  }
  return models.AutomationLog.create(doc);
}

async function createNotification(
  {
    recipient = null,
    recipientRole,
    type,
    title,
    message,
    relatedOrder = null,
    relatedProduct = null,
  },
  { session = null, models = defaultModels } = {}
) {
  const doc = {
    recipient,
    recipientRole,
    type,
    title,
    message,
    relatedOrder,
    relatedProduct,
    read: false,
  };

  if (session) {
    const [created] = await models.Notification.create([doc], { session });
    return created;
  }
  return models.Notification.create(doc);
}

/**
 * Evaluate a product's stock against the low-stock threshold (default: 5).
 * - If stock <= threshold: create ONE active alert (or update currentStock on existing active alert).
 * - If stock > threshold: resolve any active alert for that product.
 */
async function syncLowStockAlert(
  product,
  {
    session = null,
    models = defaultModels,
    threshold = env.lowStockThreshold,
    relatedOrder = null,
    orderNumber = '',
    reason = 'Stock updated',
  } = {}
) {
  const currentStock = Number(product.stock);
  const activeAlert = await models.InventoryAlert.findOne(
    { product: product._id, status: 'active' },
    null,
    withSession({}, session)
  );

  if (currentStock <= threshold) {
    if (!activeAlert) {
      let createdAlert;
      const alertDoc = {
        product: product._id,
        productName: product.name,
        sku: product.sku || '',
        category: product.category || '',
        currentStock,
        threshold,
        status: 'active',
      };

      try {
        if (session) {
          const [created] = await models.InventoryAlert.create([alertDoc], { session });
          createdAlert = created;
        } else {
          createdAlert = await models.InventoryAlert.create(alertDoc);
        }
      } catch (err) {
        // Guard against race condition hitting the unique partial index
        if (err && err.code === 11000) {
          const existing = await models.InventoryAlert.findOneAndUpdate(
            { product: product._id, status: 'active' },
            { $set: { currentStock, productName: product.name } },
            withSession({ new: true }, session)
          );
          await logAutomationEvent(
            {
              eventType: 'LOW_STOCK_ALERT_UPDATED',
              outcome: 'skipped',
              summary: `Skipped duplicate low-stock alert for "${product.name}"; updated active alert stock to ${currentStock}.`,
              details: { currentStock, threshold, alertId: existing ? existing._id : null },
              relatedOrder,
              orderNumber,
              relatedProduct: product._id,
              productName: product.name,
            },
            { session, models }
          );
          return { action: 'updated_existing', alert: existing };
        }
        throw err;
      }

      await createNotification(
        {
          recipient: null,
          recipientRole: 'admin',
          type: 'LOW_STOCK_ADMIN',
          title: `Low stock alert: ${product.name}`,
          message: `Only ${currentStock} unit(s) remaining (threshold: ${threshold}). Please restock soon.`,
          relatedOrder,
          relatedProduct: product._id,
        },
        { session, models }
      );

      await logAutomationEvent(
        {
          eventType: 'LOW_STOCK_ALERT_CREATED',
          outcome: 'warning',
          summary: `Created low-stock alert for "${product.name}" (${currentStock} remaining, threshold ${threshold}).`,
          details: { currentStock, threshold, alertId: createdAlert._id, reason },
          relatedOrder,
          orderNumber,
          relatedProduct: product._id,
          productName: product.name,
        },
        { session, models }
      );

      return { action: 'created', alert: createdAlert };
    }

    // Active alert already exists — update stock count instead of creating a duplicate
    if (activeAlert.currentStock !== currentStock) {
      activeAlert.currentStock = currentStock;
      activeAlert.productName = product.name;
      await activeAlert.save(withSession({}, session));
    }

    await logAutomationEvent(
      {
        eventType: 'LOW_STOCK_ALERT_UPDATED',
        outcome: 'skipped',
        summary: `Avoided duplicate alert for "${product.name}"; existing active alert updated to ${currentStock} unit(s).`,
        details: { currentStock, threshold, alertId: activeAlert._id, reason },
        relatedOrder,
        orderNumber,
        relatedProduct: product._id,
        productName: product.name,
      },
      { session, models }
    );

    return { action: 'updated_existing', alert: activeAlert };
  }

  // Stock is strictly above threshold — resolve any active alert
  if (activeAlert) {
    activeAlert.status = 'resolved';
    activeAlert.resolvedAt = new Date();
    activeAlert.resolvedByStock = currentStock;
    activeAlert.resolvedReason = reason;
    await activeAlert.save(withSession({}, session));

    await logAutomationEvent(
      {
        eventType: 'LOW_STOCK_ALERT_RESOLVED',
        outcome: 'success',
        summary: `Resolved low-stock alert for "${product.name}" after stock reached ${currentStock} unit(s).`,
        details: { currentStock, threshold, alertId: activeAlert._id, reason },
        relatedOrder,
        orderNumber,
        relatedProduct: product._id,
        productName: product.name,
      },
      { session, models }
    );

    return { action: 'resolved', alert: activeAlert };
  }

  return { action: 'none', alert: null };
}

/**
 * Optional email integration hook.
 * Disabled by default so the core portfolio demo never pretends emails were sent.
 */
async function triggerOptionalEmailHook(
  { subject, recipientEmail, relatedOrder = null, orderNumber = '' },
  { session = null, models = defaultModels } = {}
) {
  if (!env.enableEmailNotifications || !env.smtp.host) {
    await logAutomationEvent(
      {
        eventType: 'EMAIL_HOOK_SKIPPED',
        outcome: 'skipped',
        summary: `Optional email hook skipped for "${subject}" (ENABLE_EMAIL_NOTIFICATIONS is disabled; using in-app notifications).`,
        details: { emailEnabled: env.enableEmailNotifications, recipientConfigured: Boolean(recipientEmail) },
        relatedOrder,
        orderNumber,
      },
      { session, models }
    );
    return { sent: false, reason: 'disabled' };
  }

  // Placeholder for real SMTP transport (e.g. nodemailer) when explicitly configured.
  return { sent: false, reason: 'smtp_transport_not_installed' };
}

async function recordOrderCreatedAutomation(
  order,
  customerUserId,
  updatedProducts,
  { session = null, models = defaultModels, threshold = env.lowStockThreshold } = {}
) {
  await logAutomationEvent(
    {
      eventType: 'ORDER_CREATED',
      outcome: 'success',
      summary: `Order ${order.orderNumber} created for ₹${order.total} (${order.items.length} item line(s), ${order.paymentMethod}).`,
      details: {
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        total: order.total,
        itemCount: order.items.reduce((sum, i) => sum + i.quantity, 0),
        paymentMethod: order.paymentMethod,
      },
      relatedOrder: order._id,
      orderNumber: order.orderNumber,
    },
    { session, models }
  );

  const alertsTriggered = [];
  for (const entry of updatedProducts) {
    await logAutomationEvent(
      {
        eventType: 'STOCK_DECREMENTED',
        outcome: 'success',
        summary: `Decremented "${entry.product.name}" by ${entry.quantity} (${entry.previousStock} → ${entry.product.stock}).`,
        details: {
          previousStock: entry.previousStock,
          quantity: entry.quantity,
          newStock: entry.product.stock,
        },
        relatedOrder: order._id,
        orderNumber: order.orderNumber,
        relatedProduct: entry.product._id,
        productName: entry.product.name,
      },
      { session, models }
    );

    const alertResult = await syncLowStockAlert(entry.product, {
      session,
      models,
      threshold,
      relatedOrder: order._id,
      orderNumber: order.orderNumber,
      reason: `Order ${order.orderNumber} placed`,
    });
    if (alertResult.action !== 'none') {
      alertsTriggered.push(alertResult);
    }
  }

  const customerNotification = await createNotification(
    {
      recipient: customerUserId,
      recipientRole: 'customer',
      type: 'ORDER_CONFIRMED',
      title: `Order ${order.orderNumber} confirmed`,
      message: `Thank you for shopping with ShopKart! Your order total is ₹${order.total}. Current status: ${order.status}.`,
      relatedOrder: order._id,
    },
    { session, models }
  );

  await logAutomationEvent(
    {
      eventType: 'NOTIFICATION_CUSTOMER_CREATED',
      outcome: 'success',
      summary: `In-app confirmation notification created for customer on ${order.orderNumber}.`,
      details: { notificationId: customerNotification._id, type: 'ORDER_CONFIRMED' },
      relatedOrder: order._id,
      orderNumber: order.orderNumber,
    },
    { session, models }
  );

  const adminNotification = await createNotification(
    {
      recipient: null,
      recipientRole: 'admin',
      type: 'NEW_ORDER_ADMIN',
      title: `New order ${order.orderNumber}`,
      message: `${order.customerInfo.name} placed an order worth ₹${order.total} (${order.items.length} product line(s)).`,
      relatedOrder: order._id,
    },
    { session, models }
  );

  await logAutomationEvent(
    {
      eventType: 'NOTIFICATION_ADMIN_CREATED',
      outcome: 'success',
      summary: `In-app new-order notification created for admins on ${order.orderNumber}.`,
      details: { notificationId: adminNotification._id, type: 'NEW_ORDER_ADMIN' },
      relatedOrder: order._id,
      orderNumber: order.orderNumber,
    },
    { session, models }
  );

  return { customerNotification, adminNotification, alertsTriggered };
}

async function recordOrderStatusChangeAutomation(
  order,
  previousStatus,
  newStatus,
  { session = null, models = defaultModels, note = '' } = {}
) {
  await logAutomationEvent(
    {
      eventType: 'ORDER_STATUS_CHANGED',
      outcome: 'success',
      summary: `Order ${order.orderNumber} status updated: ${previousStatus} → ${newStatus}.`,
      details: { previousStatus, newStatus, note },
      relatedOrder: order._id,
      orderNumber: order.orderNumber,
    },
    { session, models }
  );

  const type = newStatus === 'Cancelled' ? 'ORDER_CANCELLED' : 'ORDER_STATUS_UPDATED';
  const title =
    newStatus === 'Cancelled'
      ? `Order ${order.orderNumber} cancelled`
      : `Order ${order.orderNumber} is now ${newStatus}`;
  const message = note
    ? `Your order status changed from ${previousStatus} to ${newStatus}. ${note}`
    : `Your order status changed from ${previousStatus} to ${newStatus}.`;

  const notification = await createNotification(
    {
      recipient: order.user,
      recipientRole: 'customer',
      type,
      title,
      message,
      relatedOrder: order._id,
    },
    { session, models }
  );

  await logAutomationEvent(
    {
      eventType: 'NOTIFICATION_CUSTOMER_CREATED',
      outcome: 'success',
      summary: `In-app status notification (${newStatus}) sent to customer for ${order.orderNumber}.`,
      details: { notificationId: notification._id, type, newStatus },
      relatedOrder: order._id,
      orderNumber: order.orderNumber,
    },
    { session, models }
  );

  return notification;
}

module.exports = {
  logAutomationEvent,
  createNotification,
  syncLowStockAlert,
  triggerOptionalEmailHook,
  recordOrderCreatedAutomation,
  recordOrderStatusChangeAutomation,
};
