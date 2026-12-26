const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { env } = require('../config/env');
const { configureSrvDns } = require('../config/db');
const User = require('../models/User');
const { validateEmail } = require('../middleware/validate');

async function seedAdmin() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run dev admin seed script in production mode.');
  }

  const name = (process.env.SEED_ADMIN_NAME || 'ShopKart Admin').trim();
  const email = (process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || '';

  if (!validateEmail(email)) {
    throw new Error(
      'Set SEED_ADMIN_EMAIL in server/.env before running seed:admin (see server/.env.example).'
    );
  }
  if (!password || password.length < 8) {
    throw new Error(
      'Set SEED_ADMIN_PASSWORD (at least 8 characters) in server/.env before running seed:admin.'
    );
  }

  configureSrvDns(env.mongoUri);
  await mongoose.connect(env.mongoUri);
  console.log(`[Seed Admin] Connected to MongoDB: ${mongoose.connection.name}`);

  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await User.findOne({ email });

  if (existing) {
    existing.name = name;
    existing.passwordHash = passwordHash;
    existing.role = 'admin';
    await existing.save();
    console.log(`[Seed Admin] Updated existing admin account: ${email}`);
  } else {
    await User.create({
      name,
      email,
      passwordHash,
      role: 'admin',
    });
    console.log(`[Seed Admin] Created development admin account: ${email}`);
  }

  await mongoose.disconnect();
}

seedAdmin().catch(async (err) => {
  console.error('[Seed Admin] Failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
