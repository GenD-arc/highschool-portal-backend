const Student = require('../models/Student.model');
const AppError = require('../utils/AppError');
const ResponseHandler = require('../utils/ResponseHandler');

// @desc    Get student dashboard/profile
// @route   GET /api/v1/students/dashboard
// @access  Private (Student)
exports.getDashboard = async (req, res, next) => {
  const studentId = req.user.user_id;

  const student = await Student.findById(studentId);
  
  if (!student) {
    return next(new AppError('Student not found', 404));
  }

  // Get current school year (you might want to make this dynamic)
  const currentSchoolYear = '2024-2025';

  // Get subjects
  const subjects = await Student.getSubjects(studentId);

  // Get recent achievements
  const achievements = await Student.getAchievements(studentId, currentSchoolYear);

  return ResponseHandler.success(res, {
    student,
    subjects,
    achievements
  }, 'Dashboard data retrieved successfully');
};

// @desc    Get student grades
// @route   GET /api/v1/students/grades
// @access  Private (Student)
exports.getGrades = async (req, res, next) => {
  const studentId = req.user.user_id;
  const { school_year, period_id } = req.query;

  if (!school_year) {
    return next(new AppError('School year is required', 400));
  }

  const grades = await Student.getGrades(studentId, school_year, period_id);

  return ResponseHandler.success(res, grades, 'Grades retrieved successfully');
};

// @desc    Get student achievements
// @route   GET /api/v1/students/achievements
// @access  Private (Student)
exports.getAchievements = async (req, res, next) => {
  const studentId = req.user.user_id;
  const { school_year } = req.query;

  const achievements = await Student.getAchievements(studentId, school_year);

  return ResponseHandler.success(res, achievements, 'Achievements retrieved successfully');
};

// @desc    Get student subjects
// @route   GET /api/v1/students/subjects
// @access  Private (Student)
exports.getSubjects = async (req, res, next) => {
  const studentId = req.user.user_id;

  const subjects = await Student.getSubjects(studentId);

  return ResponseHandler.success(res, subjects, 'Subjects retrieved successfully');
};

// @desc    Get student schedule
// @route   GET /api/v1/students/schedule
// @access  Private (Student)
exports.getSchedule = async (req, res, next) => {
  const studentId = req.user.user_id;

  const schedule = await Student.getSchedule(studentId);

  return ResponseHandler.success(res, schedule, 'Schedule retrieved successfully');
};

// @desc    Get all students (Admin/Adviser)
// @route   GET /api/v1/students
// @access  Private (Admin/Adviser)
exports.getAllStudents = async (req, res, next) => {
  const { page = 1, limit = 20, yearlevel, section_id, position, status_enroll, search } = req.query;

  const filters = {
    yearlevel,
    section_id,
    position,
    status_enroll,
    search,
    limit: parseInt(limit),
    offset: (parseInt(page) - 1) * parseInt(limit)
  };

  const [students, total] = await Promise.all([
    Student.getAll(filters),
    Student.count(filters)
  ]);

  return ResponseHandler.paginated(
    res,
    students,
    { page: parseInt(page), limit: parseInt(limit), total },
    'Students retrieved successfully'
  );
};

// @desc    Get student by ID (Admin/Adviser)
// @route   GET /api/v1/students/:id
// @access  Private (Admin/Adviser)
exports.getStudentById = async (req, res, next) => {
  const { id } = req.params;

  const student = await Student.findById(id);

  if (!student) {
    return next(new AppError('Student not found', 404));
  }

  return ResponseHandler.success(res, student, 'Student retrieved successfully');
};

// @desc    Get students by section (Adviser/Teacher)
// @route   GET /api/v1/students/section/:sectionId
// @access  Private (Adviser/Teacher)
exports.getStudentsBySection = async (req, res, next) => {
  const { sectionId } = req.params;

  const students = await Student.getBySection(sectionId);

  return ResponseHandler.success(res, students, 'Students retrieved successfully');
};
