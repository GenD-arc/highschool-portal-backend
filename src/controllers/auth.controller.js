const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const ResponseHandler = require('../utils/ResponseHandler');
const logger = require('../utils/logger');

// Generate JWT token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};

// @desc    Login user
// @route   POST /api/v1/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  const { email, password } = req.body;

  // Find user by email
  const user = await User.findByEmail(email);

  if (!user) {
    return next(new AppError('Invalid credentials', 401));
  }

  // Check if user is active
  if (user.status !== 'active') {
    return next(new AppError('Account is inactive. Please contact administrator', 401));
  }

  // Check password
  const isPasswordMatch = await User.comparePassword(password, user.password);

  if (!isPasswordMatch) {
    return next(new AppError('Invalid credentials', 401));
  }

  // Update last login
  await User.updateLastLogin(user.user_id);

  // Generate token
  const token = generateToken(user.user_id);

  // Remove password from output
  delete user.password;

  logger.info(`User ${user.user_id} logged in successfully`);

  return ResponseHandler.success(res, {
    token,
    user: {
      user_id: user.user_id,
      email: user.email,
      role: user.role,
      fname: user.fname,
      lname: user.lname,
      mname: user.mname
    }
  }, 'Login successful');
};

// @desc    Get current user profile
// @route   GET /api/v1/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  const user = await User.getProfile(req.user.user_id, req.user.role);

  if (!user) {
    return next(new AppError('User not found', 404));
  }

  // Remove password
  delete user.password;

  return ResponseHandler.success(res, user, 'Profile retrieved successfully');
};

// @desc    Change password
// @route   PUT /api/v1/auth/change-password
// @access  Private
exports.changePassword = async (req, res, next) => {
  const { currentPassword, newPassword } = req.body;

  // Get user with password
  const user = await User.findById(req.user.user_id);

  if (!user) {
    return next(new AppError('User not found', 404));
  }

  // Check current password
  const isPasswordMatch = await User.comparePassword(currentPassword, user.password);

  if (!isPasswordMatch) {
    return next(new AppError('Current password is incorrect', 400));
  }

  // Update password
  await User.updatePassword(user.user_id, newPassword);

  logger.info(`User ${user.user_id} changed password successfully`);

  return ResponseHandler.success(res, null, 'Password changed successfully');
};

// @desc    Logout user
// @route   POST /api/v1/auth/logout
// @access  Private
exports.logout = async (req, res, next) => {
  logger.info(`User ${req.user.user_id} logged out`);
  return ResponseHandler.success(res, null, 'Logout successful');
};

// @desc    Update profile
// @route   PUT /api/v1/auth/profile
// @access  Private
exports.updateProfile = async (req, res, next) => {
  const { fname, lname, mname, email } = req.body;
  const userId = req.user.user_id;
  const role = req.user.role;

  // Check if email is being changed and if it's already in use
  if (email && email !== req.user.email) {
    const emailExists = await User.emailExists(email, userId);
    if (emailExists) {
      return next(new AppError('Email already in use', 409));
    }
  }

  // Build update query based on role
  let tableName;
  switch (role) {
    case 'Student':
      tableName = 'student_info';
      break;
    case 'Teacher':
    case 'Adviser':
      tableName = 'teacher_info';
      break;
    case 'Admin':
      tableName = 'admin_info';
      break;
    default:
      return next(new AppError('Invalid user role', 400));
  }

  const updates = [];
  const params = [];

  if (fname) {
    updates.push('fname = ?');
    params.push(fname);
  }
  if (lname) {
    updates.push('lname = ?');
    params.push(lname);
  }
  if (mname !== undefined) {
    updates.push('mname = ?');
    params.push(mname || null);
  }

  if (updates.length > 0) {
    params.push(userId);
    const sql = `UPDATE ${tableName} SET ${updates.join(', ')} WHERE user_id = ?`;
    await require('../config/database').query(sql, params);
  }

  // Update email in tblusers if provided
  if (email) {
    await require('../config/database').query(
      'UPDATE tblusers SET email = ?, updated_at = NOW() WHERE user_id = ?',
      [email, userId]
    );
  }

  // Get updated profile
  const updatedUser = await User.getProfile(userId, role);

  logger.info(`User ${userId} updated profile`);

  return ResponseHandler.success(res, updatedUser, 'Profile updated successfully');
};
