const express = require('express');
const Product = require('../models/Product');
const { AppError } = require('../middleware/errorHandler');
const { isValidObjectId } = require('../middleware/validate');

const router = express.Router();
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Escape regex special characters for safe name search
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/products
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const {
      search,
      category,
      minPrice,
      maxPrice,
      sort,
      featured,
      bestSeller,
      limit,
      page,
    } = req.query;

    const filter = { active: true };

    if (category && Product.CATEGORIES.includes(category)) {
      filter.category = category;
    }

    if (search && String(search).trim()) {
      const safe = escapeRegex(String(search).trim());
      filter.$or = [
        { name: { $regex: safe, $options: 'i' } },
        { color: { $regex: safe, $options: 'i' } },
        { material: { $regex: safe, $options: 'i' } },
      ];
    }

    if (minPrice !== undefined && minPrice !== '') {
      const min = Number(minPrice);
      if (Number.isFinite(min) && min >= 0) {
        filter.price = { ...(filter.price || {}), $gte: min };
      }
    }

    if (maxPrice !== undefined && maxPrice !== '') {
      const max = Number(maxPrice);
      if (Number.isFinite(max) && max >= 0) {
        filter.price = { ...(filter.price || {}), $lte: max };
      }
    }

    if (featured === 'true') filter.featured = true;
    if (bestSeller === 'true') filter.bestSeller = true;

    let sortSpec = { createdAt: -1 };
    switch (sort) {
      case 'price_asc':
        sortSpec = { price: 1 };
        break;
      case 'price_desc':
        sortSpec = { price: -1 };
        break;
      case 'rating_desc':
        sortSpec = { rating: -1, reviewCount: -1 };
        break;
      case 'newest':
        sortSpec = { createdAt: -1 };
        break;
      default:
        sortSpec = { featured: -1, bestSeller: -1, createdAt: -1 };
        break;
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 60));
    const skip = (pageNum - 1) * limitNum;

    const [products, total] = await Promise.all([
      Product.find(filter).sort(sortSpec).skip(skip).limit(limitNum).lean(),
      Product.countDocuments(filter),
    ]);

    res.json({
      products,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      categories: Product.CATEGORIES,
    });
  })
);

// GET /api/products/:idOrSlug
router.get(
  '/:idOrSlug',
  asyncHandler(async (req, res) => {
    const key = String(req.params.idOrSlug).trim();
    const query = isValidObjectId(key) ? { _id: key, active: true } : { slug: key.toLowerCase(), active: true };
    const product = await Product.findOne(query).lean();

    if (!product) {
      throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
    }

    const related = await Product.find({
      _id: { $ne: product._id },
      category: product.category,
      active: true,
    })
      .sort({ bestSeller: -1, rating: -1 })
      .limit(4)
      .lean();

    res.json({ product, related });
  })
);

module.exports = router;
