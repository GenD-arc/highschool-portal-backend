const logger = require('../config/logger');

const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log error for dev
  logger.error(err);

  // MySQL duplicate key error
  if (err.code === 'ER_DUP_ENTRY') {
    const message = 'Duplicate field value entered';
    error = {
      statusCode: 400,
      message
    };
  }

  // MySQL foreign key constraint error
  if (err.code === 'ER_NO_REFERENCED_ROW' || err.code === 'ER_ROW_IS_REFERENCED') {
    const message = 'Referenced data not found or cannot delete due to existing references';
    error = {
      statusCode: 400,
      message
    };
  }

  // MySQL bad field error
  if (err.code === 'ER_BAD_FIELD_ERROR') {
    const message = 'Invalid field name in query';
    error = {
      statusCode: 400,
      message
    };
  }

  // MySQL access denied
  if (err.code === 'ER_ACCESS_DENIED_ERROR') {
    const message = 'Database access denied';
    error = {
      statusCode: 500,
      message
    };
  }

  // MySQL connection error
  if (err.code === 'ECONNREFUSED' || err.code === 'PROTOCOL_CONNECTION_LOST') {
    const message = 'Database connection error';
    error = {
      statusCode: 500,
      message
    };
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    const message = 'Invalid token';
    error = {
      statusCode: 401,
      message
    };
  }

  if (err.name === 'TokenExpiredError') {
    const message = 'Token expired';
    error = {
      statusCode: 401,
      message
    };
  }

  // Validation errors
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map(val => val.message);
    error = {
      statusCode: 400,
      message
    };
  }

  // Send response
  res.status(error.statusCode || err.statusCode || 500).json({
    success: false,
    error: error.message || 'Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

module.exports = errorHandler;
