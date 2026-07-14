const logger = require('../utils/logger');

/**
 * Wrapper for async routing functions to catch errors and forward them to the error handler.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * Express error handling middleware.
 */
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  
  logger.error(`[ROUTE ERROR] ${req.method} ${req.originalUrl} - ${err.message}`);
  if (statusCode === 500 && err.stack) {
    logger.debug(err.stack);
  }

  // MongoDB duplicate key error (e.g. unique email)
  if (err.code === 11000) {
    return res.status(409).json({
      error: 'Conflict: An account with this email already exists'
    });
  }

  // Mongoose validation errors
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map(val => val.message);
    return res.status(400).json({
      error: 'Validation failed',
      details
    });
  }

  res.status(statusCode).json({
    error: err.message || 'Internal Server Error'
  });
};

module.exports = {
  asyncHandler,
  errorHandler
};
