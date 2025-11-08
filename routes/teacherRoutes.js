const express = require('express');
const router = express.Router();
const teacherController = require('../controllers/teacher.controller');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const Joi = require('joi');

// Validation schemas
const createTeacherSchema = Joi.object({
  user_id: Joi.string().pattern(/^TID-\d{3}$/).required(),
  fname: Joi.string().max(50).required(),
  lname: Joi.string().max(50).required(),
  mname: Joi.string().max(50).allow(null, '').optional(),
  email: Joi.string().email().required(),
  position: Joi.string().valid('Adviser', 'Subject Teacher', 'Head Teacher').optional(),
  qualification: Joi.string().max(100).allow(null, '').optional(),
  hire_date: Joi.date().optional(),
  employment_status: Joi.string().valid('Full-time', 'Part-time', 'Contract', 'Resigned').optional()
});

const updateTeacherSchema = Joi.object({
  fname: Joi.string().max(50).optional(),
  lname: Joi.string().max(50).optional(),
  mname: Joi.string().max(50).allow(null, '').optional(),
  email: Joi.string().email().optional(),
  position: Joi.string().valid('Adviser', 'Subject Teacher', 'Head Teacher').optional(),
  qualification: Joi.string().max(100).allow(null, '').optional(),
  hire_date: Joi.date().optional(),
  employment_status: Joi.string().valid('Full-time', 'Part-time', 'Contract', 'Resigned').optional()
});

const assignTeacherSchema = Joi.object({
  sub_code: Joi.string().required(),
  section_id: Joi.number().integer().required(),
  yearlevel: Joi.string().required(),
  school_year: Joi.string().pattern(/^\d{4}-\d{4}$/).required()
});

// All routes require authentication
router.use(protect);

// ==================== TEACHER/ADVISER ROUTES ====================

// Teacher dashboard
router.get(
  '/dashboard',
  authorize('Teacher', 'Adviser'),
  teacherController.getDashboard
);

// Teacher profile
router.get(
  '/profile',
  authorize('Teacher', 'Adviser'),
  teacherController.getProfile
);

// Get assigned subjects
router.get(
  '/subjects',
  authorize('Teacher', 'Adviser'),
  teacherController.getAssignedSubjects
);

// Get assigned sections
router.get(
  '/sections',
  authorize('Teacher', 'Adviser'),
  teacherController.getAssignedSections
);

// Get detailed assignments
router.get(
  '/assignments',
  authorize('Teacher', 'Adviser'),
  teacherController.getDetailedAssignments
);

// Get students in a specific class
router.get(
  '/class/:subCode/:sectionId/students',
  authorize('Teacher', 'Adviser'),
  teacherController.getClassStudents
);

// Get workload summary
router.get(
  '/workload',
  authorize('Teacher', 'Adviser'),
  teacherController.getWorkloadSummary
);

// Get submission completion rate
router.get(
  '/submission-rate',
  authorize('Teacher', 'Adviser'),
  teacherController.getSubmissionRate
);

// ==================== ADVISER-ONLY ROUTES ====================

// Get adviser's assigned section
router.get(
  '/adviser/section',
  authorize('Adviser'),
  teacherController.getAdviserSection
);

// Get students in adviser's section
router.get(
  '/adviser/students',
  authorize('Adviser'),
  teacherController.getAdviserStudents
);

// ==================== ADMIN ROUTES ====================

// Get teacher statistics (must be before /:id route)
router.get(
  '/statistics',
  authorize('Admin'),
  teacherController.getTeacherStatistics
);

// Get all teachers
router.get(
  '/',
  authorize('Admin'),
  teacherController.getAllTeachers
);

// Create new teacher
router.post(
  '/',
  authorize('Admin'),
  validate(createTeacherSchema),
  teacherController.createTeacher
);

// Get teacher by ID
router.get(
  '/:id',
  authorize('Admin'),
  teacherController.getTeacherById
);

// Update teacher
router.put(
  '/:id',
  authorize('Admin'),
  validate(updateTeacherSchema),
  teacherController.updateTeacher
);

// Delete teacher
router.delete(
  '/:id',
  authorize('Admin'),
  teacherController.deleteTeacher
);

// Assign teacher to subject-section
router.post(
  '/:id/assign',
  authorize('Admin'),
  validate(assignTeacherSchema),
  teacherController.assignToSubjectSection
);

// Remove teacher from subject-section
router.delete(
  '/assignment/:assignmentId',
  authorize('Admin'),
  teacherController.removeFromSubjectSection
);

module.exports = router;