const db = require('../config/database');
const logger = require('../config/logger');
const {
  generateToken,
  hashPassword,
  comparePassword,
  generateUserId,
  successResponse,
  errorResponse
} = require('../utils/helpers');

/**
 * @desc    Login user
 * @route   POST /api/v1/auth/login
 * @access  Public
 */
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Check if user exists
    const [users] = await db.pool.query(
      'SELECT * FROM tblusers WHERE email = ?',
      [email]
    );

    if (!users || users.length === 0) {
      return res.status(401).json(
        errorResponse('Invalid credentials', 401)
      );
    }

    const user = users[0];

    // Check if user is active
    if (user.status !== 'active') {
      return res.status(401).json(
        errorResponse('Account is not active', 401)
      );
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json(
        errorResponse('Invalid credentials', 401)
      );
    }

    // Update last login
    await db.pool.query(
      'UPDATE tblusers SET last_login = NOW() WHERE user_id = ?',
      [user.user_id]
    );

    // Get user details based on role
    let userDetails = {};
    
    if (user.role === 'Student') {
      const [students] = await db.pool.query(
        'SELECT * FROM student_info WHERE user_id = ?',
        [user.user_id]
      );
      userDetails = students[0] || {};
    } else if (user.role === 'Teacher' || user.role === 'Adviser') {
      const [teachers] = await db.pool.query(
        'SELECT * FROM teacher_info WHERE user_id = ?',
        [user.user_id]
      );
      userDetails = teachers[0] || {};
    } else if (user.role === 'Admin') {
      const [admins] = await db.pool.query(
        'SELECT * FROM admin_info WHERE user_id = ?',
        [user.user_id]
      );
      userDetails = admins[0] || {};
    }

    // Generate token
    const token = generateToken(user.user_id);

    logger.info(`User ${user.user_id} logged in successfully`);

    res.status(200).json(
      successResponse('Login successful', {
        token,
        user: {
          user_id: user.user_id,
          email: user.email,
          role: user.role,
          status: user.status,
          ...userDetails,
          password: undefined // Remove password from response
        }
      })
    );
  } catch (error) {
    logger.error('Login error:', error);
    next(error);
  }
};

/**
 * @desc    Register new user (Admin only)
 * @route   POST /api/v1/auth/register
 * @access  Private/Admin
 */
exports.register = async (req, res, next) => {
  try {
    const { email, password, role } = req.body;

    // Check if user already exists
    const [existingUsers] = await db.pool.query(
      'SELECT user_id FROM tblusers WHERE email = ?',
      [email]
    );

    if (existingUsers && existingUsers.length > 0) {
      return res.status(400).json(
        errorResponse('Email already registered', 400)
      );
    }

    // Get last user ID for the role
    let prefix;
    switch (role) {
      case 'Student':
        prefix = 'SID';
        break;
      case 'Teacher':
      case 'Adviser':
        prefix = 'TID';
        break;
      case 'Admin':
        prefix = 'ADM';
        break;
      default:
        return res.status(400).json(
          errorResponse('Invalid role', 400)
        );
    }

    const [lastUsers] = await db.pool.query(
      'SELECT user_id FROM tblusers WHERE user_id LIKE ? ORDER BY user_id DESC LIMIT 1',
      [`${prefix}-%`]
    );

    const lastId = lastUsers.length > 0
      ? parseInt(lastUsers[0].user_id.split('-')[1])
      : 0;

    const newUserId = generateUserId(role, lastId);

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Insert user
    await db.pool.query(
      'INSERT INTO tblusers (user_id, email, password, role, status) VALUES (?, ?, ?, ?, ?)',
      [newUserId, email, hashedPassword, role, 'active']
    );

    logger.info(`New user registered: ${newUserId}`);

    res.status(201).json(
      successResponse('User registered successfully', {
        user_id: newUserId,
        email,
        role
      })
    );
  } catch (error) {
    logger.error('Registration error:', error);
    next(error);
  }
};

/**
 * @desc    Get current logged in user
 * @route   GET /api/v1/auth/me
 * @access  Private
 */
exports.getMe = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Get user from tblusers
    const [users] = await db.pool.query(
      'SELECT user_id, email, role, status, last_login FROM tblusers WHERE user_id = ?',
      [userId]
    );

    if (!users || users.length === 0) {
      return res.status(404).json(
        errorResponse('User not found', 404)
      );
    }

    const user = users[0];

    // Get user details based on role
    let userDetails = {};
    
    if (user.role === 'Student') {
      const [students] = await db.pool.query(
        `SELECT si.*, sec.section_name 
         FROM student_info si 
         LEFT JOIN section_info sec ON si.section_id = sec.section_id 
         WHERE si.user_id = ?`,
        [userId]
      );
      userDetails = students[0] || {};
    } else if (user.role === 'Teacher' || user.role === 'Adviser') {
      const [teachers] = await db.pool.query(
        'SELECT * FROM teacher_info WHERE user_id = ?',
        [userId]
      );
      userDetails = teachers[0] || {};
      
      // If adviser, get section info
      if (user.role === 'Adviser') {
        const [sections] = await db.pool.query(
          'SELECT * FROM section_info WHERE adviser_id = ?',
          [userId]
        );
        userDetails.advised_sections = sections;
      }
    } else if (user.role === 'Admin') {
      const [admins] = await db.pool.query(
        'SELECT * FROM admin_info WHERE user_id = ?',
        [userId]
      );
      userDetails = admins[0] || {};
    }

    res.status(200).json(
      successResponse('User data retrieved', {
        ...user,
        ...userDetails
      })
    );
  } catch (error) {
    logger.error('Get me error:', error);
    next(error);
  }
};

/**
 * @desc    Update password
 * @route   PUT /api/v1/auth/update-password
 * @access  Private
 */
exports.updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    // Get current password
    const [users] = await db.pool.query(
      'SELECT password FROM tblusers WHERE user_id = ?',
      [userId]
    );

    if (!users || users.length === 0) {
      return res.status(404).json(
        errorResponse('User not found', 404)
      );
    }

    // Verify current password
    const isValid = await comparePassword(currentPassword, users[0].password);

    if (!isValid) {
      return res.status(401).json(
        errorResponse('Current password is incorrect', 401)
      );
    }

    // Hash new password
    const hashedPassword = await hashPassword(newPassword);

    // Update password
    await db.pool.query(
      'UPDATE tblusers SET password = ?, updated_at = NOW() WHERE user_id = ?',
      [hashedPassword, userId]
    );

    logger.info(`Password updated for user: ${userId}`);

    res.status(200).json(
      successResponse('Password updated successfully')
    );
  } catch (error) {
    logger.error('Update password error:', error);
    next(error);
  }
};

/**
 * @desc    Reset password (Admin only)
 * @route   PUT /api/v1/auth/reset-password/:userId
 * @access  Private/Admin
 */
exports.resetPassword = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { newPassword } = req.body;

    // Check if user exists
    const [users] = await db.pool.query(
      'SELECT user_id FROM tblusers WHERE user_id = ?',
      [userId]
    );

    if (!users || users.length === 0) {
      return res.status(404).json(
        errorResponse('User not found', 404)
      );
    }

    // Hash new password
    const hashedPassword = await hashPassword(newPassword);

    // Update password
    await db.pool.query(
      'UPDATE tblusers SET password = ?, updated_at = NOW() WHERE user_id = ?',
      [hashedPassword, userId]
    );

    logger.info(`Password reset for user: ${userId} by admin: ${req.user.id}`);

    res.status(200).json(
      successResponse('Password reset successfully')
    );
  } catch (error) {
    logger.error('Reset password error:', error);
    next(error);
  }
};

/**
 * @desc    Logout user
 * @route   POST /api/v1/auth/logout
 * @access  Private
 */
exports.logout = async (req, res, next) => {
  try {
    logger.info(`User ${req.user.id} logged out`);

    res.status(200).json(
      successResponse('Logout successful')
    );
  } catch (error) {
    logger.error('Logout error:', error);
    next(error);
  }
};
