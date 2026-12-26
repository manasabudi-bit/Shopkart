const express = require('express');
const Notification = require('../models/Notification');
const { requireAuth } = require('../middleware/auth');
const { assertObjectId } = require('../middleware/validate');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function buildScopeFilter(user) {
  if (user.role === 'admin') {
    return {
      $or: [{ recipient: user._id }, { recipientRole: 'admin' }],
    };
  }
  return { recipient: user._id, recipientRole: 'customer' };
}

// GET /api/notifications
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const scope = buildScopeFilter(req.user);
    const [notifications, unreadCount] = await Promise.all([
      Notification.find(scope).sort({ createdAt: -1 }).limit(50).lean(),
      Notification.countDocuments({ ...scope, read: false }),
    ]);

    res.json({ notifications, unreadCount });
  })
);

// PATCH /api/notifications/read-all
router.patch(
  '/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    const scope = buildScopeFilter(req.user);
    await Notification.updateMany({ ...scope, read: false }, { $set: { read: true } });
    res.json({ ok: true, unreadCount: 0 });
  })
);

// PATCH /api/notifications/:id/read
router.patch(
  '/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, 'notification ID');
    const scope = buildScopeFilter(req.user);
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, ...scope },
      { $set: { read: true } },
      { new: true }
    );
    if (!notification) {
      throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
    }
    res.json({ notification });
  })
);

module.exports = router;
