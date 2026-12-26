const express = require('express');
const Order = require('../models/Order');
const { requireAuth } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { assertObjectId } = require('../middleware/validate');
const { createOrder, updateOrderStatus } = require('../services/orderService');
const { triggerOptionalEmailHook } = require('../services/automationService');

const router = express.Router();
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// POST /api/orders
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { items, customerInfo, paymentMethod, idempotencyKey } = req.body;

    const { order, duplicate } = await createOrder({
      user: req.user,
      items,
      customerInfo,
      paymentMethod,
      idempotencyKey,
    });

    if (!duplicate) {
      // Clear user's persisted cart after successful order
      req.user.cart = [];
      req.user.phone = order.customerInfo.phone;
      req.user.address = order.customerInfo.address;
      await req.user.save();

      // Clearly disabled optional email hook (logs honestly as skipped)
      await triggerOptionalEmailHook({
        subject: `Order ${order.orderNumber} confirmation`,
        recipientEmail: req.user.email,
        relatedOrder: order._id,
        orderNumber: order.orderNumber,
      });
    }

    res.status(duplicate ? 200 : 201).json({
      order,
      duplicate,
      message: duplicate
        ? 'Duplicate submission prevented — returned your existing order.'
        : 'Order placed successfully.',
    });
  })
);

// GET /api/orders/mine
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json({ orders });
  })
);

// GET /api/orders/:id
router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, 'order ID');
    const order = await Order.findById(req.params.id).lean();
    if (!order) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }
    if (String(order.user) !== String(req.user._id) && req.user.role !== 'admin') {
      throw new AppError('You do not have permission to view this order.', 403, 'FORBIDDEN');
    }
    res.json({ order });
  })
);

// POST /api/orders/:id/cancel
router.post(
  '/:id/cancel',
  requireAuth,
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, 'order ID');
    const note = String(req.body.note || 'Cancelled by customer.').trim().slice(0, 200);

    const { order, stockRestoredNow, changed } = await updateOrderStatus({
      orderId: req.params.id,
      newStatus: 'Cancelled',
      actorUser: req.user,
      note,
    });

    res.json({
      order,
      stockRestoredNow,
      changed,
      message: stockRestoredNow
        ? 'Order cancelled and inventory restored.'
        : 'Order was already cancelled; stock was not restored again.',
    });
  })
);

module.exports = router;
