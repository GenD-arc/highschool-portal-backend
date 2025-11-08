const express = require('express');
const router = express.Router();
const {
  login,
  register,
  getMe,
  updatePassword,
  resetPassword,
  logout
} = require('../controllers/authController');
const { protect, authorize } = require('../middleware/auth');
const { loginValidation, validate } = require('../middleware/validators');
const { body } = require('express-validator');

// Public routes
router.post('/login', loginValidation, validate, login);

// Protected routes
router.use(protect); // All routes below require authentication

router.get('/me', getMe);
router.post('/logout', logout);
router.put(
  '/update-password',
  [
    body('currentPassword')
      .notEmpty()
      .withMessage('Current password is required'),
    body('newPassword')
      .notEmpty()
      .withMessage('New password is required')
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters'),
    validate
  ],
  updatePassword
);

// Admin only routes
router.post(
  '/register',
  authorize('Admin'),
  [
    body('email')
      .trim()
      .isEmail()
      .withMessage('Please provide a valid email')
      .normalizeEmail(),
    body('password')
      .notEmpty()
      .withMessage('Password is required')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
    body('role')
      .isIn(['Student', 'Teacher', 'Adviser', 'Admin'])
      .withMessage('Invalid role'),
    validate
  ],
  register
);

router.put(
  '/reset-password/:userId',
  authorize('Admin'),
  [
    body('newPassword')
      .notEmpty()
      .withMessage('New password is required')
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters'),
    validate
  ],
  resetPassword
);

module.exports = router;
