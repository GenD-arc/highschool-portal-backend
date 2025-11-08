const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const {
  loginSchema,
  changePasswordSchema,
  updateProfileSchema
} = require('../validators/auth.validators');

// Public routes
router.post('/login', validate(loginSchema), authController.login);

// Protected routes
router.use(protect); // All routes after this require authentication

router.get('/me', authController.getMe);
router.post('/logout', authController.logout);
router.put('/change-password', validate(changePasswordSchema), authController.changePassword);
router.put('/profile', validate(updateProfileSchema), authController.updateProfile);

module.exports = router;
