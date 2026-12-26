const express = require('express');
const Product = require('../models/Product');
const { requireAuth } = require('../middleware/auth');
const { assertObjectId, sanitizePositiveInt } = require('../middleware/validate');

const router = express.Router();
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

async function formatHydratedCart(rawCart) {
  if (!Array.isArray(rawCart) || rawCart.length === 0) return [];
  const ids = rawCart.map((c) => c.product);
  const products = await Product.find({ _id: { $in: ids }, active: true }).lean();
  const map = new Map(products.map((p) => [String(p._id), p]));

  const hydrated = [];
  for (const item of rawCart) {
    const product = map.get(String(item.product));
    if (!product || product.stock <= 0) continue;
    hydrated.push({
      productId: String(product._id),
      size: item.size || product.sizes?.[0] || 'M',
      quantity: Math.min(Number(item.quantity) || 1, product.stock),
      product,
    });
  }
  return hydrated;
}

// GET /api/account/cart
router.get(
  '/cart',
  requireAuth,
  asyncHandler(async (req, res) => {
    const cart = await formatHydratedCart(req.user.cart);
    res.json({ cart });
  })
);

// PUT /api/account/cart  (replace or sync cart from client, clamped to real stock)
router.put(
  '/cart',
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const ids = items.map((i) => i.productId).filter(Boolean);
    const products = await Product.find({ _id: { $in: ids }, active: true }).lean();
    const map = new Map(products.map((p) => [String(p._id), p]));

    const nextCart = [];
    const seen = new Map();

    for (const raw of items) {
      const pid = String(raw.productId || '');
      const product = map.get(pid);
      if (!product || product.stock <= 0) continue;
      const size = String(raw.size || product.sizes?.[0] || 'M').slice(0, 20);
      const qty = sanitizePositiveInt(raw.quantity, 1, product.stock);
      const key = `${pid}::${size}`;
      if (seen.has(key)) {
        const idx = seen.get(key);
        nextCart[idx].quantity = Math.min(nextCart[idx].quantity + qty, product.stock);
      } else {
        seen.set(key, nextCart.length);
        nextCart.push({ product: product._id, quantity: qty, size });
      }
    }

    req.user.cart = nextCart;
    await req.user.save();

    const cart = await formatHydratedCart(req.user.cart);
    res.json({ cart });
  })
);

// GET /api/account/wishlist
router.get(
  '/wishlist',
  requireAuth,
  asyncHandler(async (req, res) => {
    const products = await Product.find({
      _id: { $in: req.user.wishlist || [] },
      active: true,
    }).lean();
    res.json({ wishlist: products });
  })
);

// PUT /api/account/wishlist (sync list of productIds)
router.put(
  '/wishlist',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rawIds = Array.isArray(req.body.productIds) ? req.body.productIds : [];
    const unique = Array.from(new Set(rawIds.map((id) => String(id))));
    const validProducts = await Product.find({
      _id: { $in: unique },
      active: true,
    }).lean();

    req.user.wishlist = validProducts.map((p) => p._id);
    await req.user.save();

    res.json({ wishlist: validProducts });
  })
);

// POST /api/account/wishlist/:productId
router.post(
  '/wishlist/:productId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { productId } = req.params;
    assertObjectId(productId, 'product ID');
    const exists = req.user.wishlist.some((id) => String(id) === productId);
    if (exists) {
      req.user.wishlist = req.user.wishlist.filter((id) => String(id) !== productId);
    } else {
      req.user.wishlist.push(productId);
    }
    await req.user.save();
    const products = await Product.find({ _id: { $in: req.user.wishlist }, active: true }).lean();
    res.json({ wishlist: products, inWishlist: !exists });
  })
);

module.exports = router;
