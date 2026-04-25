const { NODE_ENV } = require('../config/env');

const errorHandler = (err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err);

  // Prisma errors
  if (err.code === 'P2002') {
    const field = err.meta?.target?.[0] || 'field';
    return res.status(409).json({
      message: `A record with this ${field} already exists`,
      field,
    });
  }

  if (err.code === 'P2025') {
    return res.status(404).json({ message: 'Record not found' });
  }

  if (err.code === 'P2003') {
    return res.status(400).json({ message: 'Related record not found' });
  }

  // Stripe errors
  if (err.type === 'StripeInvalidRequestError') {
    return res.status(400).json({ message: err.message });
  }

  // Multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'File too large. Max size is 5MB' });
  }

  // Zod validation errors (handled in validate middleware, but fallback)
  if (err.name === 'ZodError') {
    return res.status(422).json({
      message: 'Validation failed',
      errors: err.errors.map((e) => ({ field: e.path.join('.'), message: e.message })),
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Internal server error';

  res.status(statusCode).json({
    message,
    ...(NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
