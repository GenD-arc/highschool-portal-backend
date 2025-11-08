const express = require('express');
const router = express.Router();
const studentController = require('../controllers/student.controller');
const { protect, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// Student-specific routes
router.get('/dashboard', authorize('Student'), studentController.getDashboard);
router.get('/grades', authorize('Student'), studentController.getGrades);
router.get('/achievements', authorize('Student'), studentController.getAchievements);
router.get('/subjects', authorize('Student'), studentController.getSubjects);
router.get('/schedule', authorize('Student'), studentController.getSchedule);

// Admin/Adviser routes
router.get('/', authorize('Admin', 'Adviser'), studentController.getAllStudents);
router.get('/section/:sectionId', authorize('Admin', 'Adviser', 'Teacher'), studentController.getStudentsBySection);
router.get('/:id', authorize('Admin', 'Adviser'), studentController.getStudentById);

module.exports = router;
