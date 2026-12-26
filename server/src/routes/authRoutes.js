const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { signToken, requireAuth } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { validateEmail } = require('../middleware/validate');

const router = express.Router();

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (name.length < 2) {
      throw new AppError('Please enter your name (at least 2 characters).', 400, 'INVALID_NAME');
    }
    if (!validateEmail(email)) {
      throw new AppError('Please enter a valid email address.', 400, 'INVALID_EMAIL');
    }
    if (password.length < 6) {
      throw new AppError('Password must be at least 6 characters long.', 400, 'WEAK_PASSWORD');
    }

    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // SECURITY: Always force role='customer' on public registration. Never trust client role.
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'customer',
      wishlist: [],
      cart: [],
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: user.toSafeJSON(),
    });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!validateEmail(email) || !password) {
      throw new AppError('Please provide a valid email and password.', 400, 'INVALID_CREDENTIALS');
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const token = signToken(user);
    return res.json({
      token,
      user: user.toSafeJSON(),
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user.toSafeJSON() });
  })
);

router.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const name = req.body.name !== undefined ? String(req.body.name).trim() : req.user.name;
    const phone = req.body.phone !== undefined ? String(req.body.phone).trim() : req.user.phone;
    const address = req.body.address !== undefined ? String(req.body.address).trim() : req.user.address;

    if (name.length < 2) {
      throw new AppError('Name must be at least 2 characters.', 400, 'INVALID_NAME');
    }

    req.user.name = name;
    req.user.phone = phone;
    req.user.address = address;
    await req.user.save();

    res.json({ user: req.user.toSafeJSON() });
  })
);

module.exports = router;
