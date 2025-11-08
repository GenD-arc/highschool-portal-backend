const express = require('express');
const router = express.Router();
const {
  submitGrades,
  getGrades,
  updateGrade,
  deleteGrade,
  getSubmissions,
  enableGradeEdit
} = require('../controllers/gradeController');
const { protect, authorize } = require('../middleware/auth');
const { gradeSubmissionValidation, validate } = require('../middleware/validators');

// All routes require authentication
router.use(protect);

// Grade viewing - accessible by teachers, advisers, and admins
router.get('/', authorize('Teacher', 'Adviser', 'Admin'), getGrades);

// Grade submissions - accessible by teachers and advisers
router.post(
  '/submit',
  authorize('Teacher', 'Adviser'),
  gradeSubmissionValidation,
  validate,
  submitGrades
);

router.get(
  '/submissions',
  authorize('Teacher', 'Adviser', 'Admin'),
  getSubmissions
);

// Grade updates - teachers can update their own, admins can update any
router.put('/:gradeId', authorize('Teacher', 'Adviser', 'Admin'), updateGrade);

// Admin-only routes
router.delete('/:gradeId', authorize('Admin'), deleteGrade);
router.put(
  '/submissions/:submissionId/enable-edit',
  authorize('Admin'),
  enableGradeEdit
);

module.exports = router;
