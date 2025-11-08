const express = require('express');
const router = express.Router();
const gradeController = require('../controllers/grade.controller');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const Joi = require('joi');

// Validation schemas
const submitGradesSchema = Joi.object({
  sub_code: Joi.string().required(),
  section_id: Joi.number().integer().required(),
  school_year: Joi.string().pattern(/^\d{4}-\d{4}$/).required(),
  period_id: Joi.number().integer().required(),
  grades: Joi.array().items(
    Joi.object({
      user_id: Joi.string().required(),
      final_grade: Joi.number().min(0).max(100).required(),
      remarks: Joi.string().optional()
    })
  ).min(1).required()
});

const updateGradeSchema = Joi.object({
  final_grade: Joi.number().min(0).max(100).required(),
  remarks: Joi.string().optional()
});

const recalculateAchievementsSchema = Joi.object({
  section_id: Joi.number().integer().required(),
  school_year: Joi.string().pattern(/^\d{4}-\d{4}$/).required(),
  period_id: Joi.number().integer().required()
});

// All routes require authentication
router.use(protect);

// ==================== TEACHER ROUTES ====================

// Get teacher's assigned subjects and sections
router.get(
  '/teacher/assignments',
  authorize('Teacher', 'Adviser'),
  gradeController.getTeacherAssignments
);

// Get students in a section for grading
router.get(
  '/teacher/students',
  authorize('Teacher', 'Adviser'),
  gradeController.getStudentsForGrading
);

// Check if can submit grades
router.get(
  '/teacher/can-submit',
  authorize('Teacher', 'Adviser'),
  gradeController.checkCanSubmitGrades
);

// Submit grades
router.post(
  '/teacher/submit',
  authorize('Teacher', 'Adviser'),
  validate(submitGradesSchema),
  gradeController.submitGrades
);

// Get submission history
router.get(
  '/teacher/submissions',
  authorize('Teacher', 'Adviser'),
  gradeController.getSubmissionHistory
);

// ==================== ADMIN ROUTES ====================

// Get all grades with filters
router.get(
  '/admin/all',
  authorize('Admin'),
  gradeController.getAllGrades
);

// Update a single grade
router.put(
  '/admin/:gradeId',
  authorize('Admin'),
  validate(updateGradeSchema),
  gradeController.updateGrade
);

// Delete a grade
router.delete(
  '/admin/:gradeId',
  authorize('Admin'),
  gradeController.deleteGrade
);

// Recalculate achievements for a section
router.post(
  '/admin/recalculate-achievements',
  authorize('Admin'),
  validate(recalculateAchievementsSchema),
  gradeController.recalculateAchievements
);

// Get grade statistics
router.get(
  '/admin/statistics',
  authorize('Admin'),
  gradeController.getGradeStatistics
);

// ==================== ADVISER ROUTES ====================

// Get section grades summary
router.get(
  '/section/:sectionId/summary',
  authorize('Adviser', 'Admin'),
  gradeController.getSectionGradesSummary
);

// ==================== STUDENT/GENERAL ROUTES ====================

// Get grades for a specific student
// Students can view their own, Admin/Adviser can view any
router.get(
  '/student/:studentId',
  authorize('Student', 'Teacher', 'Adviser', 'Admin'),
  gradeController.getStudentGrades
);

module.exports = router;