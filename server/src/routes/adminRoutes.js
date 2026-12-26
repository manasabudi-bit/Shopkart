const express = require('express');
const Product = require('../models/Product');
const Order = require('../models/Order');
const InventoryAlert = require('../models/InventoryAlert');
const AutomationLog = require('../models/AutomationLog');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { assertObjectId, sanitizeNonNegativeInt, slugify } = require('../middleware/validate');
const { getAdminOverviewStats } = require('../services/salesService');
const { updateOrderStatus } = require('../services/orderService');
const { syncLowStockAlert, logAutomationEvent } = require('../services/automationService');
const { env } = require('../config/env');

const router = express.Router();
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// All admin routes strictly enforce JWT authentication + admin role on the server.
router.use(requireAuth, requireAdmin);

// GET /api/admin/overview
router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const overview = await getAdminOverviewStats();
    res.json(overview);
  })
);

// GET /api/admin/products
router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.category && Product.CATEGORIES.includes(req.query.category)) {
      filter.category = req.query.category;
    }
    if (req.query.lowStock === 'true') {
      filter.stock = { $lte: env.lowStockThreshold };
    }
    if (req.query.includeInactive !== 'true') {
      filter.active = true;
    }

    const products = await Product.find(filter).sort({ updatedAt: -1 }).lean();
    res.json({ products, lowStockThreshold: env.lowStockThreshold });
  })
);

// POST /api/admin/products
router.post(
  '/products',
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || '').trim();
    const category = String(req.body.category || '').trim();
    const price = Number(req.body.price);
    const stock = sanitizeNonNegativeInt(req.body.stock);
    const description = String(req.body.description || '').trim();
    const image = String(req.body.image || '').trim();

    if (name.length < 2) throw new AppError('Product name is required.', 400);
    if (!Product.CATEGORIES.includes(category)) {
      throw new AppError('Category must be Women, Men, or Kids.', 400);
    }
    if (!Number.isFinite(price) || price <= 0) {
      throw new AppError('Price must be a positive number.', 400);
    }
    if (stock === null) {
      throw new AppError('Stock must be a non-negative integer.', 400);
    }
    if (description.length < 10) {
      throw new AppError('Description must be at least 10 characters.', 400);
    }
    if (!image) {
      throw new AppError('Product image URL is required.', 400);
    }

    const baseSlug = slugify(name) || 'product';
    const existingSlug = await Product.findOne({ slug: baseSlug });
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const sizes = Array.isArray(req.body.sizes)
      ? req.body.sizes.map((s) => String(s).trim()).filter(Boolean)
      : String(req.body.sizes || 'S,M,L,XL')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const product = await Product.create({
      name,
      slug,
      sku: String(req.body.sku || `SK-${category[0]}-${Date.now().toString().slice(-4)}`).toUpperCase(),
      category,
      price: Math.round(price),
      compareAtPrice: req.body.compareAtPrice ? Math.round(Number(req.body.compareAtPrice)) : null,
      rating: Number.isFinite(Number(req.body.rating)) ? Math.min(5, Math.max(0, Number(req.body.rating))) : 4.5,
      reviewCount: sanitizeNonNegativeInt(req.body.reviewCount) || 0,
      stock,
      description,
      material: String(req.body.material || 'Cotton Blend').trim(),
      color: String(req.body.color || 'Classic').trim(),
      sizes: sizes.length ? sizes : ['S', 'M', 'L', 'XL'],
      image,
      featured: Boolean(req.body.featured),
      bestSeller: Boolean(req.body.bestSeller),
      active: req.body.active !== undefined ? Boolean(req.body.active) : true,
    });

    await syncLowStockAlert(product, {
      reason: 'Product created by admin',
    });

    res.status(201).json({ product });
  })
);

// PATCH /api/admin/products/:id
router.patch(
  '/products/:id',
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, 'product ID');
    const product = await Product.findById(req.params.id);
    if (!product) throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');

    const previousStock = product.stock;
    const allowedFields = [
      'name',
      'sku',
      'category',
      'description',
      'material',
      'color',
      'image',
      'featured',
      'bestSeller',
      'active',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        product[field] = req.body[field];
      }
    }

    if (req.body.price !== undefined) {
      const price = Number(req.body.price);
      if (!Number.isFinite(price) || price <= 0) {
        throw new AppError('Price must be a positive number.', 400);
      }
      product.price = Math.round(price);
    }

    if (req.body.compareAtPrice !== undefined) {
      product.compareAtPrice =
        req.body.compareAtPrice === '' || req.body.compareAtPrice === null
          ? null
          : Math.round(Number(req.body.compareAtPrice));
    }

    if (req.body.sizes !== undefined) {
      product.sizes = Array.isArray(req.body.sizes)
        ? req.body.sizes.map((s) => String(s).trim()).filter(Boolean)
        : String(req.body.sizes)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    }

    if (req.body.stock !== undefined) {
      const nextStock = sanitizeNonNegativeInt(req.body.stock);
      if (nextStock === null) {
        throw new AppError('Stock must be a non-negative integer.', 400);
      }
      product.stock = nextStock;
    }

    await product.save();

    if (product.stock !== previousStock) {
      await logAutomationEvent({
        eventType: 'INVENTORY_ADJUSTED_BY_ADMIN',
        outcome: 'success',
        summary: `Admin adjusted stock for "${product.name}" (${previousStock} → ${product.stock}).`,
        details: { previousStock, newStock: product.stock, adminEmail: req.user.email },
        relatedProduct: product._id,
        productName: product.name,
      });

      await syncLowStockAlert(product, {
        reason: `Inventory updated by admin (${previousStock} → ${product.stock})`,
      });
    }

    res.json({ product });
  })
);

// PATCH /api/admin/products/:id/stock
router.patch(
  '/products/:id/stock',
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, 'product ID');
    const nextStock = sanitizeNonNegativeInt(req.body.stock);
    if (nextStock === null) {
      throw new AppError('Stock must be a non-negative integer.', 400, 'INVALID_STOCK');
    }

    const product = await Product.findById(req.params.id);
    if (!product) throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');

    const previousStock = product.stock;
    product.stock = nextStock;
    await product.save();

    await logAutomationEvent({
      eventType: 'INVENTORY_ADJUSTED_BY_ADMIN',
      outcome: 'success',
      summary: `Admin updated stock for "${product.name}" from ${previousStock} to ${nextStock} unit(s).`,
      details: { previousStock, newStock: nextStock, adminEmail: req.user.email },
      relatedProduct: product._id,
      productName: product.name,
    });

    const alertResult = await syncLowStockAlert(product, {
      reason: `Admin stock update (${previousStock} → ${nextStock})`,
    });

    res.json({ product, alertAction: alertResult.action, alert: alertResult.alert });
  })
);

// DELETE /api/admin/products/:id (soft deactivate to preserve order history integrity)
router.delete(
  '/products/:id',
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, 'product ID');
    const hardDelete = req.query.permanent === 'true';

    if (hardDelete) {
      const deleted = await Product.findByIdAndDelete(req.params.id);
      if (!deleted) throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
      return res.json({ deleted: true, id: req.params.id });
    }

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: { active: false } },
      { new: true }
    );
    if (!product) throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
    return res.json({ deactivated: true, product });
  })
);

// GET /api/admin/orders
router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status && Order.ORDER_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .populate('user', 'name email')
      .lean();

    res.json({ orders, statuses: Order.ORDER_STATUSES });
  })
);

// PATCH /api/admin/orders/:id/status
router.patch(
  '/orders/:id/status',
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, 'order ID');
    const newStatus = String(req.body.status || '').trim();
    const note = String(req.body.note || '').trim().slice(0, 200);

    const { order, stockRestoredNow, changed } = await updateOrderStatus({
      orderId: req.params.id,
      newStatus,
      actorUser: req.user,
      note,
    });

    res.json({
      order,
      stockRestoredNow,
      changed,
      message: changed
        ? `Order status updated to ${order.status}.${stockRestoredNow ? ' Stock restored automatically.' : ''}`
        : `Order is already ${order.status}.`,
    });
  })
);

// GET /api/admin/alerts
router.get(
  '/alerts',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status === 'active' || req.query.status === 'resolved') {
      filter.status = req.query.status;
    }
    const alerts = await InventoryAlert.find(filter)
      .sort({ status: 1, updatedAt: -1 })
      .populate('product', 'name sku category stock price image active')
      .lean();

    res.json({ alerts, threshold: env.lowStockThreshold });
  })
);

// GET /api/admin/automation-logs
router.get(
  '/automation-logs',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.eventType && req.query.eventType !== 'ALL') {
      filter.eventType = req.query.eventType;
    }
    if (req.query.outcome && req.query.outcome !== 'ALL') {
      filter.outcome = req.query.outcome;
    }
    if (req.query.orderNumber && String(req.query.orderNumber).trim()) {
      filter.orderNumber = { $regex: String(req.query.orderNumber).trim(), $options: 'i' };
    }

    const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 100));

    const [logs, summaryAgg] = await Promise.all([
      AutomationLog.find(filter).sort({ timestamp: -1 }).limit(limit).lean(),
      AutomationLog.aggregate([
        { $group: { _id: '$outcome', count: { $sum: 1 } } },
      ]),
    ]);

    const summary = summaryAgg.reduce(
      (acc, row) => {
        acc[row._id] = row.count;
        acc.total += row.count;
        return acc;
      },
      { total: 0, success: 0, warning: 0, skipped: 0, failed: 0 }
    );

    res.json({ logs, summary });
  })
);

module.exports = router;
