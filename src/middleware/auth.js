const jwt = require('jsonwebtoken');
const AppError = require('../utils/AppError');
const { query } = require('../config/database');

// Protect routes - verify JWT token
const protect = async (req, res, next) => {
  let token;

  // Check if token exists in headers
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  // Make sure token exists
  if (!token) {
    return next(new AppError('Not authorized to access this route', 401));
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Get user from database
    const sql = `
      SELECT u.user_id, u.email, u.role, u.status 
      FROM tblusers u 
      WHERE u.user_id = ? AND u.status = 'active'
    `;
    
    const users = await query(sql, [decoded.id]);

    if (users.length === 0) {
      return next(new AppError('User no longer exists or is inactive', 401));
    }

    // Grant access to protected route
    req.user = users[0];
    next();
  } catch (error) {
    return next(new AppError('Not authorized to access this route', 401));
  }
};

// Authorize roles
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(
          `User role ${req.user.role} is not authorized to access this route`,
          403
        )
      );
    }
    next();
  };
};

// Check if user is the owner of the resource or has admin/adviser role
const checkOwnership = (resourceUserIdField = 'user_id') => {
  return (req, res, next) => {
    const resourceUserId = req.params[resourceUserIdField] || req.body[resourceUserIdField];
    
    // Admin and advisers can access any resource
    if (['Admin', 'Adviser'].includes(req.user.role)) {
      return next();
    }

    // Check if user is accessing their own resource
    if (req.user.user_id !== resourceUserId) {
      return next(
        new AppError('Not authorized to access this resource', 403)
      );
    }

    next();
  };
};

// Optional auth - doesn't fail if no token, just doesn't set req.user
const optionalAuth = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const sql = `SELECT user_id, email, role FROM tblusers WHERE user_id = ? AND status = 'active'`;
    const users = await query(sql, [decoded.id]);

    if (users.length > 0) {
      req.user = users[0];
    }
  } catch (error) {
    // Token invalid, but we continue without user
  }

  next();
};

module.exports = {
  protect,
  authorize,
  checkOwnership,
  optionalAuth
};
