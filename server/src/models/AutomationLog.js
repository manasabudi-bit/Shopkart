const mongoose = require('mongoose');

const automationLogSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      required: true,
      enum: [
        'ORDER_VALIDATED',
        'ORDER_CREATED',
        'ORDER_DUPLICATE_PREVENTED',
        'ORDER_STOCK_INSUFFICIENT',
        'STOCK_DECREMENTED',
        'STOCK_RESTORED',
        'STOCK_RESTORE_SKIPPED_DUPLICATE',
        'LOW_STOCK_ALERT_CREATED',
        'LOW_STOCK_ALERT_UPDATED',
        'LOW_STOCK_ALERT_RESOLVED',
        'NOTIFICATION_CUSTOMER_CREATED',
        'NOTIFICATION_ADMIN_CREATED',
        'ORDER_STATUS_CHANGED',
        'INVENTORY_ADJUSTED_BY_ADMIN',
        'EMAIL_HOOK_SKIPPED',
      ],
      index: true,
    },
    outcome: {
      type: String,
      enum: ['success', 'warning', 'skipped', 'failed'],
      default: 'success',
      index: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    relatedOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
      index: true,
    },
    orderNumber: {
      type: String,
      default: '',
    },
    relatedProduct: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
      index: true,
    },
    productName: {
      type: String,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: false,
  }
);

module.exports = mongoose.model('AutomationLog', automationLogSchema);
