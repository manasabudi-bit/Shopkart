const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/shopkart',
  useTransactions: (process.env.USE_TRANSACTIONS || 'auto').toLowerCase(),
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
  lowStockThreshold: Number(process.env.LOW_STOCK_THRESHOLD) || 5,
  freeDeliveryThreshold: Number(process.env.FREE_DELIVERY_THRESHOLD) || 1000,
  deliveryFee: Number(process.env.DELIVERY_FEE) || 50,
  enableEmailNotifications: process.env.ENABLE_EMAIL_NOTIFICATIONS === 'true',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'no-reply@shopkart.example',
  },
};

function assertRuntimeEnv() {
  if (!env.jwtSecret) {
    if (env.nodeEnv === 'production') {
      throw new Error('JWT_SECRET must be set in production.');
    }
    console.warn(
      '[ShopKart] WARNING: JWT_SECRET is not set. Create server/.env from server/.env.example before running in production.'
    );
    env.jwtSecret = 'dev-only-insecure-fallback-change-me-in-env';
  }
}

module.exports = { env, assertRuntimeEnv };
