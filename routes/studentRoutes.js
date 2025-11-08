const express = require('express');
const router = express.Router();
const {
  getAllStudents,
  getStudent,
  createStudent,
  updateStudent,
  deleteStudent,
  getStudentGrades,
  getStudentAchievements,
  getStudentsBySection
} = require('../controllers/studentController');
const { protect, authorize } = require('../middleware/auth');
const {
  createStudentValidation,
  userIdValidation,
  paginationValidation,
  validate
} = require('../middleware/validators');

// All routes require authentication
router.use(protect);

// Routes accessible by Teachers, Advisers, and Admins
router.get(
  '/',
  authorize('Teacher', 'Adviser', 'Admin'),
  paginationValidation,
  validate,
  getAllStudents
);

router.get(
  '/section/:sectionId',
  authorize('Teacher', 'Adviser', 'Admin'),
  getStudentsBySection
);

// Routes accessible by all authenticated users (students can view their own data)
router.get('/:userId', userIdValidation, validate, getStudent);
router.get('/:userId/grades', userIdValidation, validate, getStudentGrades);
router.get('/:userId/achievements', userIdValidation, validate, getStudentAchievements);

// Admin-only routes
router.post(
  '/',
  authorize('Admin'),
  createStudentValidation,
  validate,
  createStudent
);

router.put(
  '/:userId',
  authorize('Admin'),
  userIdValidation,
  validate,
  updateStudent
);

router.delete(
  '/:userId',
  authorize('Admin'),
  userIdValidation,
  validate,
  deleteStudent
);

module.exports = router;
