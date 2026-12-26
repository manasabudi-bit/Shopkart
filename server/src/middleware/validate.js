const mongoose = require('mongoose');
const { AppError } = require('./errorHandler');

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function assertObjectId(id, label = 'ID') {
  if (!isValidObjectId(id)) {
    throw new AppError(`Invalid ${label}.`, 400, 'INVALID_ID');
  }
}

function validateEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validatePhone(phone) {
  if (typeof phone !== 'string') return false;
  const digits = phone.replace(/[\s\-+()]/g, '');
  return /^\d{10,15}$/.test(digits);
}

function sanitizePositiveInt(value, fallback = 1, max = 100) {
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1) {
    return fallback;
  }
  return Math.min(num, max);
}

function sanitizeNonNegativeInt(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
    return null;
  }
  return num;
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

module.exports = {
  isValidObjectId,
  assertObjectId,
  validateEmail,
  validatePhone,
  sanitizePositiveInt,
  sanitizeNonNegativeInt,
  slugify,
};
