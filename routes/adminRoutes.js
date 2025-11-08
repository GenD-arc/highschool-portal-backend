const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const Joi = require('joi');

// Validation schemas
const schoolYearSchema = Joi.object({
  school_year: Joi.string().pattern(/^\d{4}-\d{4}$/).required(),
  start_date: Joi.date().required(),
  end_date: Joi.date().required(),
  is_active: Joi.boolean().optional()
});

const updateSchoolYearSchema = Joi.object({
  start_date: Joi.date().optional(),
  end_date: Joi.date().optional(),
  is_active: Joi.boolean().optional()
});

const sectionSchema = Joi.object({
  section_name: Joi.string().max(50).required(),
  yearlevel: Joi.string().required(),
  school_year: Joi.string().pattern(/^\d{4}-\d{4}$/).required(),
  adviser_id: Joi.string().allow(null, '').optional(),
  max_capacity: Joi.number().integer().min(1).optional()
});

const updateSectionSchema = Joi.object({
  section_name: Joi.string().max(50).optional(),
  yearlevel: Joi.string().optional(),
  adviser_id: Joi.string().allow(null, '').optional(),
  max_capacity: Joi.number().integer().min(1).optional()
});

const assignAdviserSchema = Joi.object({
  adviser_id: Joi.string().required()
});

const subjectSchema = Joi.object({
  sub_code: Joi.string().pattern(/^[A-Z0-9\-]+$/).required(),
  sub_name: Joi.string().max(100).required(),
  teacher_id: Joi.string().allow(null, '').optional(),
  yearlevel: Joi.string().required(),
  school_year: Joi.string().pattern(/^\d{4}-\d{4}$/).required()
});

const updateSubjectSchema = Joi.object({
  sub_name: Joi.string().max(100).optional(),
  teacher_id: Joi.string().allow(null, '').optional(),
  yearlevel: Joi.string().optional()
});

const bulkSubjectsSchema = Joi.object({
  subjects: Joi.array().items(
    Joi.object({
      sub_code: Joi.string().pattern(/^[A-Z0-9\-]+$/).required(),
      sub_name: Joi.string().max(100).required(),
      teacher_id: Joi.string().allow(null, '').optional(),
      yearlevel: Joi.string().required()
    })
  ).min(1).required(),
  school_year: Joi.string().pattern(/^\d{4}-\d{4}$/).required()
});

const gradingPeriodSchema = Joi.object({
  school_year: Joi.string().pattern(/^\d{4}-\d{4}$/).required(),
  yearlevel: Joi.string().required(),
  grading_period: Joi.string().required(),
  period_type: Joi.string().valid('Quarter', 'Semester').required(),
  start_date: Joi.date().required(),
  end_date: Joi.date().required(),
  grade_input_start: Joi.date().allow(null).optional(),
  grade_input_end: Joi.date().allow(null).optional(),
  is_open: Joi.boolean().optional()
});

const updateGradingPeriodSchema = Joi.object({
  grading_period: Joi.string().optional(),
  start_date: Joi.date().optional(),
  end_date: Joi.date().optional(),
  grade_input_start: Joi.date().allow(null).optional(),
  grade_input_end: Joi.date().allow(null).optional(),
  is_open: Joi.boolean().optional()
});

const generatePeriodsSchema = Joi.object({
  school_year: Joi.string().pattern(/^\d{4}-\d{4}$/).required()
});

// All admin routes require authentication and admin authorization
router.use(protect);
router.use(authorize('Admin'));

// ==================== DASHBOARD ====================

/**
 * @route   GET /api/v1/admin/dashboard
 * @desc    Get admin dashboard with system overview
 * @access  Private (Admin)
 */
router.get('/dashboard', adminController.getDashboard);

/**
 * @route   GET /api/v1/admin/statistics
 * @desc    Get system-wide statistics
 * @access  Private (Admin)
 */
router.get('/statistics', adminController.getSystemStatistics);

// ==================== SCHOOL YEAR MANAGEMENT ====================

/**
 * @route   GET /api/v1/admin/school-years
 * @desc    Get all school years
 * @access  Private (Admin)
 */
router.get('/school-years', adminController.getAllSchoolYears);

/**
 * @route   POST /api/v1/admin/school-years
 * @desc    Create new school year
 * @access  Private (Admin)
 */
router.post(
  '/school-years',
  validate(schoolYearSchema),
  adminController.createSchoolYear
);

/**
 * @route   GET /api/v1/admin/school-years/:schoolYear
 * @desc    Get school year by ID with details
 * @access  Private (Admin)
 */
router.get('/school-years/:schoolYear', adminController.getSchoolYearById);

/**
 * @route   PUT /api/v1/admin/school-years/:schoolYear
 * @desc    Update school year
 * @access  Private (Admin)
 */
router.put(
  '/school-years/:schoolYear',
  validate(updateSchoolYearSchema),
  adminController.updateSchoolYear
);

/**
 * @route   DELETE /api/v1/admin/school-years/:schoolYear
 * @desc    Delete school year
 * @access  Private (Admin)
 */
router.delete('/school-years/:schoolYear', adminController.deleteSchoolYear);

/**
 * @route   PUT /api/v1/admin/school-years/:schoolYear/activate
 * @desc    Set active school year
 * @access  Private (Admin)
 */
router.put('/school-years/:schoolYear/activate', adminController.setActiveSchoolYear);

/**
 * @route   POST /api/v1/admin/school-years/:fromYear/copy-to/:toYear
 * @desc    Copy structure from previous school year
 * @access  Private (Admin)
 */
router.post('/school-years/:fromYear/copy-to/:toYear', adminController.copySchoolYearStructure);

// ==================== SECTION MANAGEMENT ====================

/**
 * @route   GET /api/v1/admin/sections
 * @desc    Get all sections with filters
 * @access  Private (Admin)
 */
router.get('/sections', adminController.getAllSections);

/**
 * @route   POST /api/v1/admin/sections
 * @desc    Create new section
 * @access  Private (Admin)
 */
router.post(
  '/sections',
  validate(sectionSchema),
  adminController.createSection
);

/**
 * @route   GET /api/v1/admin/sections/:id
 * @desc    Get section by ID with details
 * @access  Private (Admin)
 */
router.get('/sections/:id', adminController.getSectionById);

/**
 * @route   PUT /api/v1/admin/sections/:id
 * @desc    Update section
 * @access  Private (Admin)
 */
router.put(
  '/sections/:id',
  validate(updateSectionSchema),
  adminController.updateSection
);

/**
 * @route   DELETE /api/v1/admin/sections/:id
 * @desc    Delete section
 * @access  Private (Admin)
 */
router.delete('/sections/:id', adminController.deleteSection);

/**
 * @route   PUT /api/v1/admin/sections/:id/assign-adviser
 * @desc    Assign adviser to section
 * @access  Private (Admin)
 */
router.put(
  '/sections/:id/assign-adviser',
  validate(assignAdviserSchema),
  adminController.assignAdviser
);

// ==================== SUBJECT MANAGEMENT ====================

/**
 * @route   GET /api/v1/admin/subjects
 * @desc    Get all subjects with filters
 * @access  Private (Admin)
 */
router.get('/subjects', adminController.getAllSubjects);

/**
 * @route   POST /api/v1/admin/subjects
 * @desc    Create new subject
 * @access  Private (Admin)
 */
router.post(
  '/subjects',
  validate(subjectSchema),
  adminController.createSubject
);

/**
 * @route   POST /api/v1/admin/subjects/bulk
 * @desc    Bulk create subjects
 * @access  Private (Admin)
 */
router.post(
  '/subjects/bulk',
  validate(bulkSubjectsSchema),
  adminController.bulkCreateSubjects
);

/**
 * @route   GET /api/v1/admin/subjects/:subCode/:schoolYear
 * @desc    Get subject by code with details
 * @access  Private (Admin)
 */
router.get('/subjects/:subCode/:schoolYear', adminController.getSubjectByCode);

/**
 * @route   PUT /api/v1/admin/subjects/:subCode/:schoolYear
 * @desc    Update subject
 * @access  Private (Admin)
 */
router.put(
  '/subjects/:subCode/:schoolYear',
  validate(updateSubjectSchema),
  adminController.updateSubject
);

/**
 * @route   DELETE /api/v1/admin/subjects/:subCode/:schoolYear
 * @desc    Delete subject
 * @access  Private (Admin)
 */
router.delete('/subjects/:subCode/:schoolYear', adminController.deleteSubject);

// ==================== GRADING PERIOD MANAGEMENT ====================

/**
 * @route   GET /api/v1/admin/grading-periods
 * @desc    Get all grading periods with filters
 * @access  Private (Admin)
 */
router.get('/grading-periods', adminController.getAllGradingPeriods);

/**
 * @route   POST /api/v1/admin/grading-periods
 * @desc    Create grading period
 * @access  Private (Admin)
 */
router.post(
  '/grading-periods',
  validate(gradingPeriodSchema),
  adminController.createGradingPeriod
);

/**
 * @route   POST /api/v1/admin/grading-periods/generate
 * @desc    Generate grading periods for school year
 * @access  Private (Admin)
 */
router.post(
  '/grading-periods/generate',
  validate(generatePeriodsSchema),
  adminController.generateGradingPeriods
);

/**
 * @route   GET /api/v1/admin/grading-periods/:id
 * @desc    Get grading period by ID with statistics
 * @access  Private (Admin)
 */
router.get('/grading-periods/:id', adminController.getGradingPeriodById);

/**
 * @route   PUT /api/v1/admin/grading-periods/:id
 * @desc    Update grading period
 * @access  Private (Admin)
 */
router.put(
  '/grading-periods/:id',
  validate(updateGradingPeriodSchema),
  adminController.updateGradingPeriod
);

/**
 * @route   DELETE /api/v1/admin/grading-periods/:id
 * @desc    Delete grading period
 * @access  Private (Admin)
 */
router.delete('/grading-periods/:id', adminController.deleteGradingPeriod);

/**
 * @route   PUT /api/v1/admin/grading-periods/:id/open
 * @desc    Open grading period for submissions
 * @access  Private (Admin)
 */
router.put('/grading-periods/:id/open', adminController.openGradingPeriod);

/**
 * @route   PUT /api/v1/admin/grading-periods/:id/close
 * @desc    Close grading period and lock submissions
 * @access  Private (Admin)
 */
router.put('/grading-periods/:id/close', adminController.closeGradingPeriod);

module.exports = router;