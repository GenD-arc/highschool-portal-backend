const express = require('express');
const router = express.Router();
const adviserController = require('../controllers/adviser.controller');
const { protect, authorize } = require('../middleware/auth');

// All adviser routes require authentication and adviser authorization
router.use(protect);
router.use(authorize('Adviser'));

// ==================== SECTION OVERVIEW ====================

/**
 * @route   GET /api/v1/advisers/section
 * @desc    Get adviser's section overview with statistics
 * @access  Private (Adviser)
 */
router.get('/section', adviserController.getSectionOverview);

// ==================== STUDENT MANAGEMENT ====================

/**
 * @route   GET /api/v1/advisers/students
 * @desc    Get all students in adviser's section with grades
 * @access  Private (Adviser)
 */
router.get('/students', adviserController.getStudents);

/**
 * @route   GET /api/v1/advisers/students/:studentId
 * @desc    Get detailed profile of a student
 * @access  Private (Adviser)
 */
router.get('/students/:studentId', adviserController.getStudentProfile);

// ==================== GRADE REPORTS ====================

/**
 * @route   GET /api/v1/advisers/grades/summary
 * @desc    Get section grades summary by subject
 * @access  Private (Adviser)
 */
router.get('/grades/summary', adviserController.getGradesSummary);

/**
 * @route   GET /api/v1/advisers/reports/performance
 * @desc    Get comprehensive section performance report
 * @access  Private (Adviser)
 */
router.get('/reports/performance', adviserController.getPerformanceReport);

// ==================== ACHIEVEMENTS ====================

/**
 * @route   GET /api/v1/advisers/honors
 * @desc    Get students with honors (Highest, High, Honors)
 * @access  Private (Adviser)
 */
router.get('/honors', adviserController.getStudentsWithHonors);

// ==================== ANALYTICS ====================

/**
 * @route   GET /api/v1/advisers/analytics
 * @desc    Get section analytics and trends
 * @access  Private (Adviser)
 */
router.get('/analytics', adviserController.getSectionAnalytics);

// ==================== SUBJECT-SPECIFIC VIEWS ====================

/**
 * @route   GET /api/v1/advisers/subjects/:subCode/grades
 * @desc    Get grades for a specific subject in section
 * @access  Private (Adviser)
 */
router.get('/subjects/:subCode/grades', adviserController.getSubjectGrades);

module.exports = router;