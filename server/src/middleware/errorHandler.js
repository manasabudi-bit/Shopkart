class AppError extends Error {
  constructor(message, statusCode = 400, code = 'BAD_REQUEST', details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
  });
}

function errorHandler(err, req, res, next) {
  // Handle duplicate key error from MongoDB
  if (err && err.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return res.status(409).json({
      error: fields.length
        ? `A record with this ${fields.join(', ')} already exists.`
        : 'Duplicate record detected.',
      code: 'DUPLICATE_KEY',
    });
  }

  // Handle Mongoose validation error
  if (err && err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      error: messages.join('. ') || 'Validation failed.',
      code: 'VALIDATION_ERROR',
    });
  }

  // Handle invalid ObjectId
  if (err && err.name === 'CastError') {
    return res.status(400).json({
      error: `Invalid ${err.path || 'identifier'}.`,
      code: 'INVALID_ID',
    });
  }

  const statusCode = err && err.statusCode ? err.statusCode : 500;
  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error. Please try again.'
      : err.message || 'Internal server error.';

  if (statusCode >= 500) {
    console.error('[ShopKart Error]', err);
  }

  return res.status(statusCode).json({
    error: message,
    code: (err && err.code) || (statusCode >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
    ...(err && err.details ? { details: err.details } : {}),
  });
}

module.exports = { AppError, notFoundHandler, errorHandler };
