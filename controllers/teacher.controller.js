const Teacher = require('../models/Teacher.model');
const AppError = require('../utils/AppError');
const ResponseHandler = require('../utils/ResponseHandler');
const logger = require('../utils/logger');

// ==================== TEACHER DASHBOARD & PROFILE ====================

/**
 * @desc    Get teacher dashboard
 * @route   GET /api/v1/teachers/dashboard
 * @access  Private (Teacher, Adviser)
 */
exports.getDashboard = async (req, res, next) => {
  const teacherId = req.user.user_id;
  const { school_year } = req.query;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const dashboardData = await Teacher.getDashboardData(teacherId, school_year);

  return ResponseHandler.success(
    res,
    dashboardData,
    'Dashboard data retrieved successfully'
  );
};

/**
 * @desc    Get teacher profile
 * @route   GET /api/v1/teachers/profile
 * @access  Private (Teacher, Adviser)
 */
exports.getProfile = async (req, res, next) => {
  const teacherId = req.user.user_id;

  const teacher = await Teacher.findById(teacherId);

  if (!teacher) {
    return next(new AppError('Teacher not found', 404));
  }

  return ResponseHandler.success(res, teacher, 'Profile retrieved successfully');
};

// ==================== SUBJECT & SECTION ASSIGNMENTS ====================

/**
 * @desc    Get teacher's assigned subjects
 * @route   GET /api/v1/teachers/subjects
 * @access  Private (Teacher, Adviser)
 */
exports.getAssignedSubjects = async (req, res, next) => {
  const teacherId = req.user.user_id;
  const { school_year } = req.query;

  const subjects = await Teacher.getAssignedSubjects(teacherId, school_year);

  return ResponseHandler.success(
    res,
    subjects,
    'Assigned subjects retrieved successfully'
  );
};

/**
 * @desc    Get teacher's assigned sections
 * @route   GET /api/v1/teachers/sections
 * @access  Private (Teacher, Adviser)
 */
exports.getAssignedSections = async (req, res, next) => {
  const teacherId = req.user.user_id;
  const { school_year } = req.query;

  const sections = await Teacher.getAssignedSections(teacherId, school_year);

  return ResponseHandler.success(
    res,
    sections,
    'Assigned sections retrieved successfully'
  );
};

/**
 * @desc    Get detailed subject-section assignments
 * @route   GET /api/v1/teachers/assignments
 * @access  Private (Teacher, Adviser)
 */
exports.getDetailedAssignments = async (req, res, next) => {
  const teacherId = req.user.user_id;
  const { school_year } = req.query;

  const assignments = await Teacher.getDetailedAssignments(teacherId, school_year);

  return ResponseHandler.success(
    res,
    assignments,
    'Assignments retrieved successfully'
  );
};

/**
 * @desc    Get students in a specific class
 * @route   GET /api/v1/teachers/class/:subCode/:sectionId/students
 * @access  Private (Teacher, Adviser)
 */
exports.getClassStudents = async (req, res, next) => {
  const teacherId = req.user.user_id;
  const { subCode, sectionId } = req.params;
  const { school_year } = req.query;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const students = await Teacher.getClassStudents(
    teacherId,
    subCode,
    sectionId,
    school_year
  );

  if (students === null) {
    return next(new AppError('You are not assigned to this class', 403));
  }

  return ResponseHandler.success(
    res,
    {
      students,
      totalStudents: students.length,
      subCode,
      sectionId
    },
    'Class students retrieved successfully'
  );
};

// ==================== WORKLOAD & ANALYTICS ====================

/**
 * @desc    Get teacher workload summary
 * @route   GET /api/v1/teachers/workload
 * @access  Private (Teacher, Adviser)
 */
exports.getWorkloadSummary = async (req, res, next) => {
  const teacherId = req.user.user_id;
  const { school_year } = req.query;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const workload = await Teacher.getWorkloadSummary(teacherId, school_year);

  return ResponseHandler.success(
    res,
    workload,
    'Workload summary retrieved successfully'
  );
};

/**
 * @desc    Get grade submission completion rate
 * @route   GET /api/v1/teachers/submission-rate
 * @access  Private (Teacher, Adviser)
 */
exports.getSubmissionRate = async (req, res, next) => {
  const teacherId = req.user.user_id;
  const { school_year } = req.query;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const submissionRate = await Teacher.getSubmissionCompletionRate(
    teacherId,
    school_year
  );

  return ResponseHandler.success(
    res,
    submissionRate,
    'Submission rate retrieved successfully'
  );
};

// ==================== ADVISER-SPECIFIC OPERATIONS ====================

/**
 * @desc    Get adviser's assigned section
 * @route   GET /api/v1/teachers/adviser/section
 * @access  Private (Adviser)
 */
exports.getAdviserSection = async (req, res, next) => {
  const adviserId = req.user.user_id;
  const { school_year } = req.query;

  const section = await Teacher.getAdviserSection(adviserId, school_year);

  if (!section) {
    return next(new AppError('No section assigned to this adviser', 404));
  }

  return ResponseHandler.success(
    res,
    section,
    'Adviser section retrieved successfully'
  );
};

/**
 * @desc    Get students in adviser's section
 * @route   GET /api/v1/teachers/adviser/students
 * @access  Private (Adviser)
 */
exports.getAdviserStudents = async (req, res, next) => {
  const adviserId = req.user.user_id;
  const { school_year } = req.query;

  const students = await Teacher.getAdviserStudents(adviserId, school_year);

  return ResponseHandler.success(
    res,
    {
      students,
      totalStudents: students.length
    },
    'Adviser students retrieved successfully'
  );
};

// ==================== ADMIN OPERATIONS ====================

/**
 * @desc    Get all teachers (Admin)
 * @route   GET /api/v1/teachers
 * @access  Private (Admin)
 */
exports.getAllTeachers = async (req, res, next) => {
  const {
    page = 1,
    limit = 20,
    position,
    employment_status,
    search
  } = req.query;

  const filters = {
    position,
    employment_status,
    search,
    limit: parseInt(limit),
    offset: (parseInt(page) - 1) * parseInt(limit)
  };

  const [teachers, total] = await Promise.all([
    Teacher.getAll(filters),
    Teacher.count(filters)
  ]);

  return ResponseHandler.paginated(
    res,
    teachers,
    { page: parseInt(page), limit: parseInt(limit), total },
    'Teachers retrieved successfully'
  );
};

/**
 * @desc    Get teacher by ID (Admin)
 * @route   GET /api/v1/teachers/:id
 * @access  Private (Admin)
 */
exports.getTeacherById = async (req, res, next) => {
  const { id } = req.params;

  const teacher = await Teacher.findById(id);

  if (!teacher) {
    return next(new AppError('Teacher not found', 404));
  }

  // Get additional info
  const currentSchoolYear = '2024-2025'; // You might want to make this dynamic
  const [subjects, sections, assignments] = await Promise.all([
    Teacher.getAssignedSubjects(id, currentSchoolYear),
    Teacher.getAssignedSections(id, currentSchoolYear),
    Teacher.getDetailedAssignments(id, currentSchoolYear)
  ]);

  return ResponseHandler.success(
    res,
    {
      teacher,
      subjects,
      sections,
      assignments
    },
    'Teacher details retrieved successfully'
  );
};

/**
 * @desc    Create new teacher (Admin)
 * @route   POST /api/v1/teachers
 * @access  Private (Admin)
 */
exports.createTeacher = async (req, res, next) => {
  const { user_id, fname, lname, mname, email, position, qualification, hire_date, employment_status } = req.body;

  // Check if user_id already exists
  const User = require('../models/User.model');
  const existingUser = await User.findById(user_id);
  
  if (existingUser) {
    return next(new AppError('User ID already exists', 409));
  }

  // Check if email already exists
  const emailExists = await User.emailExists(email);
  if (emailExists) {
    return next(new AppError('Email already in use', 409));
  }

  const result = await Teacher.create({
    user_id,
    fname,
    lname,
    mname,
    email,
    position: position || 'Subject Teacher',
    qualification,
    hire_date,
    employment_status: employment_status || 'Full-time'
  });

  logger.info(`Teacher ${user_id} created by admin ${req.user.user_id}`);

  return ResponseHandler.created(
    res,
    result,
    'Teacher created successfully'
  );
};

/**
 * @desc    Update teacher (Admin)
 * @route   PUT /api/v1/teachers/:id
 * @access  Private (Admin)
 */
exports.updateTeacher = async (req, res, next) => {
  const { id } = req.params;
  const updateData = req.body;

  const teacher = await Teacher.findById(id);
  if (!teacher) {
    return next(new AppError('Teacher not found', 404));
  }

  // Check if email is being changed and if it's available
  if (updateData.email && updateData.email !== teacher.email) {
    const User = require('../models/User.model');
    const emailExists = await User.emailExists(updateData.email, id);
    if (emailExists) {
      return next(new AppError('Email already in use', 409));
    }
  }

  await Teacher.update(id, updateData);

  logger.info(`Teacher ${id} updated by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, null, 'Teacher updated successfully');
};

/**
 * @desc    Delete teacher (Admin)
 * @route   DELETE /api/v1/teachers/:id
 * @access  Private (Admin)
 */
exports.deleteTeacher = async (req, res, next) => {
  const { id } = req.params;

  const teacher = await Teacher.findById(id);
  if (!teacher) {
    return next(new AppError('Teacher not found', 404));
  }

  await Teacher.delete(id);

  logger.info(`Teacher ${id} deleted by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, null, 'Teacher deleted successfully');
};

/**
 * @desc    Assign teacher to subject-section (Admin)
 * @route   POST /api/v1/teachers/:id/assign
 * @access  Private (Admin)
 */
exports.assignToSubjectSection = async (req, res, next) => {
  const { id } = req.params;
  const { sub_code, section_id, yearlevel, school_year } = req.body;

  if (!sub_code || !section_id || !yearlevel || !school_year) {
    return next(new AppError('sub_code, section_id, yearlevel, and school_year are required', 400));
  }

  // Check if teacher exists
  const teacher = await Teacher.findById(id);
  if (!teacher) {
    return next(new AppError('Teacher not found', 404));
  }

  // Check if already assigned
  const isAssigned = await Teacher.isAssignedTo(id, sub_code, section_id, school_year);
  if (isAssigned) {
    return next(new AppError('Teacher already assigned to this subject-section', 409));
  }

  await Teacher.assignToSubjectSection(id, sub_code, section_id, yearlevel, school_year);

  logger.info(`Teacher ${id} assigned to ${sub_code} - Section ${section_id} by admin ${req.user.user_id}`);

  return ResponseHandler.success(
    res,
    null,
    'Teacher assigned to subject-section successfully'
  );
};

/**
 * @desc    Remove teacher from subject-section (Admin)
 * @route   DELETE /api/v1/teachers/assignment/:assignmentId
 * @access  Private (Admin)
 */
exports.removeFromSubjectSection = async (req, res, next) => {
  const { assignmentId } = req.params;

  await Teacher.removeFromSubjectSection(assignmentId);

  logger.info(`Assignment ${assignmentId} removed by admin ${req.user.user_id}`);

  return ResponseHandler.success(
    res,
    null,
    'Teacher removed from subject-section successfully'
  );
};

/**
 * @desc    Get teacher statistics (Admin)
 * @route   GET /api/v1/teachers/statistics
 * @access  Private (Admin)
 */
exports.getTeacherStatistics = async (req, res, next) => {
  const { query } = require('../config/database');

  const [totalTeachers] = await query(
    'SELECT COUNT(*) as total FROM teacher_info'
  );

  const [byPosition] = await query(
    `SELECT position, COUNT(*) as count 
     FROM teacher_info 
     GROUP BY position`
  );

  const [byEmploymentStatus] = await query(
    `SELECT employment_status, COUNT(*) as count 
     FROM teacher_info 
     GROUP BY employment_status`
  );

  const [activeTeachers] = await query(
    `SELECT COUNT(*) as count 
     FROM teacher_info t
     JOIN tblusers u ON t.user_id = u.user_id
     WHERE u.status = 'active'`
  );

  return ResponseHandler.success(
    res,
    {
      totalTeachers: totalTeachers[0].total,
      activeTeachers: activeTeachers[0].count,
      byPosition,
      byEmploymentStatus
    },
    'Teacher statistics retrieved successfully'
  );
};