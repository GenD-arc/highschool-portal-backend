const SchoolYear = require('../models/SchoolYear.model');
const Section = require('../models/Section.model');
const Subject = require('../models/Subject.model');
const GradingPeriod = require('../models/GradingPeriod.model');
const User = require('../models/User.model');
const Student = require('../models/Student.model');
const Teacher = require('../models/Teacher.model');
const AppError = require('../utils/AppError');
const ResponseHandler = require('../utils/ResponseHandler');
const logger = require('../utils/logger');

// ==================== DASHBOARD ====================

/**
 * @desc    Get admin dashboard with system overview
 * @route   GET /api/v1/admin/dashboard
 * @access  Private (Admin)
 */
exports.getDashboard = async (req, res, next) => {
  const { query } = require('../config/database');

  // Get active school year
  const activeSchoolYear = await SchoolYear.getActive();

  if (!activeSchoolYear) {
    return next(new AppError('No active school year found', 404));
  }

  // Get counts
  const [
    [studentCount],
    [teacherCount],
    [sectionCount],
    [subjectCount],
    [openPeriods]
  ] = await Promise.all([
    query('SELECT COUNT(*) as count FROM student_info WHERE status_enroll = "Enrolled"'),
    query('SELECT COUNT(*) as count FROM teacher_info'),
    query('SELECT COUNT(*) as count FROM section_info WHERE school_year = ?', [activeSchoolYear.school_year]),
    query('SELECT COUNT(*) as count FROM subject_info WHERE school_year = ?', [activeSchoolYear.school_year]),
    GradingPeriod.getOpen(activeSchoolYear.school_year)
  ]);

  // Get recent activities (last 10 grade submissions)
  const [recentSubmissions] = await query(
    `SELECT gs.submission_id, gs.sub_code, s.sub_name, sec.section_name,
            gs.submitted_at, CONCAT(t.fname, ' ', t.lname) as teacher_name
     FROM grade_submissions gs
     JOIN subject_info s ON gs.sub_code = s.sub_code AND gs.school_year = s.school_year
     JOIN section_info sec ON gs.section_id = sec.section_id
     JOIN teacher_info t ON gs.teacher_id = t.user_id
     WHERE gs.school_year = ?
     ORDER BY gs.submitted_at DESC
     LIMIT 10`,
    [activeSchoolYear.school_year]
  );

  return ResponseHandler.success(res, {
    activeSchoolYear,
    statistics: {
      totalStudents: studentCount[0].count,
      totalTeachers: teacherCount[0].count,
      totalSections: sectionCount[0].count,
      totalSubjects: subjectCount[0].count,
      openGradingPeriods: openPeriods.length
    },
    recentSubmissions
  }, 'Dashboard data retrieved successfully');
};

// ==================== SCHOOL YEAR MANAGEMENT ====================

/**
 * @desc    Get all school years
 * @route   GET /api/v1/admin/school-years
 * @access  Private (Admin)
 */
exports.getAllSchoolYears = async (req, res, next) => {
  const schoolYears = await SchoolYear.getAll();
  return ResponseHandler.success(res, schoolYears, 'School years retrieved successfully');
};

/**
 * @desc    Get school year by ID with details
 * @route   GET /api/v1/admin/school-years/:schoolYear
 * @access  Private (Admin)
 */
exports.getSchoolYearById = async (req, res, next) => {
  const { schoolYear } = req.params;

  const schoolYearData = await SchoolYear.getWithDetails(schoolYear);

  if (!schoolYearData) {
    return next(new AppError('School year not found', 404));
  }

  return ResponseHandler.success(res, schoolYearData, 'School year retrieved successfully');
};

/**
 * @desc    Create new school year
 * @route   POST /api/v1/admin/school-years
 * @access  Private (Admin)
 */
exports.createSchoolYear = async (req, res, next) => {
  const { school_year, start_date, end_date, is_active } = req.body;

  // Validate format
  if (!SchoolYear.validateFormat(school_year)) {
    return next(new AppError('Invalid school year format. Use YYYY-YYYY', 400));
  }

  const result = await SchoolYear.create({
    school_year,
    start_date,
    end_date,
    is_active: is_active || false
  });

  logger.info(`School year ${school_year} created by admin ${req.user.user_id}`);

  return ResponseHandler.created(res, result, 'School year created successfully');
};

/**
 * @desc    Update school year
 * @route   PUT /api/v1/admin/school-years/:schoolYear
 * @access  Private (Admin)
 */
exports.updateSchoolYear = async (req, res, next) => {
  const { schoolYear } = req.params;

  const exists = await SchoolYear.exists(schoolYear);
  if (!exists) {
    return next(new AppError('School year not found', 404));
  }

  await SchoolYear.update(schoolYear, req.body);

  logger.info(`School year ${schoolYear} updated by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, null, 'School year updated successfully');
};

/**
 * @desc    Delete school year
 * @route   DELETE /api/v1/admin/school-years/:schoolYear
 * @access  Private (Admin)
 */
exports.deleteSchoolYear = async (req, res, next) => {
  const { schoolYear } = req.params;

  try {
    await SchoolYear.delete(schoolYear);
    logger.info(`School year ${schoolYear} deleted by admin ${req.user.user_id}`);
    return ResponseHandler.success(res, null, 'School year deleted successfully');
  } catch (error) {
    return next(new AppError(error.message, 400));
  }
};

/**
 * @desc    Set active school year
 * @route   PUT /api/v1/admin/school-years/:schoolYear/activate
 * @access  Private (Admin)
 */
exports.setActiveSchoolYear = async (req, res, next) => {
  const { schoolYear } = req.params;

  const exists = await SchoolYear.exists(schoolYear);
  if (!exists) {
    return next(new AppError('School year not found', 404));
  }

  await SchoolYear.setActive(schoolYear);

  logger.info(`School year ${schoolYear} set as active by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, null, 'School year activated successfully');
};

/**
 * @desc    Copy structure from previous school year
 * @route   POST /api/v1/admin/school-years/:fromYear/copy-to/:toYear
 * @access  Private (Admin)
 */
exports.copySchoolYearStructure = async (req, res, next) => {
  const { fromYear, toYear } = req.params;

  const fromExists = await SchoolYear.exists(fromYear);
  const toExists = await SchoolYear.exists(toYear);

  if (!fromExists) {
    return next(new AppError('Source school year not found', 404));
  }

  if (!toExists) {
    return next(new AppError('Target school year not found. Create it first.', 404));
  }

  const result = await SchoolYear.copyStructureFrom(fromYear, toYear);

  logger.info(`Structure copied from ${fromYear} to ${toYear} by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, result, 'School year structure copied successfully');
};

// ==================== SECTION MANAGEMENT ====================

/**
 * @desc    Get all sections
 * @route   GET /api/v1/admin/sections
 * @access  Private (Admin)
 */
exports.getAllSections = async (req, res, next) => {
  const { page = 1, limit = 20, school_year, yearlevel, adviser_id, search } = req.query;

  const filters = {
    school_year,
    yearlevel,
    adviser_id,
    search,
    limit: parseInt(limit),
    offset: (parseInt(page) - 1) * parseInt(limit)
  };

  const [sections, total] = await Promise.all([
    Section.getAll(filters),
    Section.count(filters)
  ]);

  return ResponseHandler.paginated(
    res,
    sections,
    { page: parseInt(page), limit: parseInt(limit), total },
    'Sections retrieved successfully'
  );
};

/**
 * @desc    Get section by ID with details
 * @route   GET /api/v1/admin/sections/:id
 * @access  Private (Admin)
 */
exports.getSectionById = async (req, res, next) => {
  const { id } = req.params;

  const section = await Section.getWithDetails(id);

  if (!section) {
    return next(new AppError('Section not found', 404));
  }

  return ResponseHandler.success(res, section, 'Section retrieved successfully');
};

/**
 * @desc    Create new section
 * @route   POST /api/v1/admin/sections
 * @access  Private (Admin)
 */
exports.createSection = async (req, res, next) => {
  const { section_name, yearlevel, school_year, adviser_id, max_capacity } = req.body;

  try {
    const result = await Section.create({
      section_name,
      yearlevel,
      school_year,
      adviser_id,
      max_capacity
    });

    logger.info(`Section ${section_name} created by admin ${req.user.user_id}`);

    return ResponseHandler.created(res, result, 'Section created successfully');
  } catch (error) {
    return next(new AppError(error.message, 400));
  }
};

/**
 * @desc    Update section
 * @route   PUT /api/v1/admin/sections/:id
 * @access  Private (Admin)
 */
exports.updateSection = async (req, res, next) => {
  const { id } = req.params;

  const section = await Section.findById(id);
  if (!section) {
    return next(new AppError('Section not found', 404));
  }

  await Section.update(id, req.body);

  logger.info(`Section ${id} updated by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, null, 'Section updated successfully');
};

/**
 * @desc    Delete section
 * @route   DELETE /api/v1/admin/sections/:id
 * @access  Private (Admin)
 */
exports.deleteSection = async (req, res, next) => {
  const { id } = req.params;

  try {
    await Section.delete(id);
    logger.info(`Section ${id} deleted by admin ${req.user.user_id}`);
    return ResponseHandler.success(res, null, 'Section deleted successfully');
  } catch (error) {
    return next(new AppError(error.message, 400));
  }
};

/**
 * @desc    Assign adviser to section
 * @route   PUT /api/v1/admin/sections/:id/assign-adviser
 * @access  Private (Admin)
 */
exports.assignAdviser = async (req, res, next) => {
  const { id } = req.params;
  const { adviser_id } = req.body;

  if (!adviser_id) {
    return next(new AppError('adviser_id is required', 400));
  }

  try {
    await Section.assignAdviser(id, adviser_id);
    logger.info(`Adviser ${adviser_id} assigned to section ${id} by admin ${req.user.user_id}`);
    return ResponseHandler.success(res, null, 'Adviser assigned successfully');
  } catch (error) {
    return next(new AppError(error.message, 400));
  }
};

// ==================== SUBJECT MANAGEMENT ====================

/**
 * @desc    Get all subjects
 * @route   GET /api/v1/admin/subjects
 * @access  Private (Admin)
 */
exports.getAllSubjects = async (req, res, next) => {
  const { page = 1, limit = 50, school_year, yearlevel, teacher_id, search } = req.query;

  const filters = {
    school_year,
    yearlevel,
    teacher_id,
    search,
    limit: parseInt(limit),
    offset: (parseInt(page) - 1) * parseInt(limit)
  };

  const [subjects, total] = await Promise.all([
    Subject.getAll(filters),
    Subject.count(filters)
  ]);

  return ResponseHandler.paginated(
    res,
    subjects,
    { page: parseInt(page), limit: parseInt(limit), total },
    'Subjects retrieved successfully'
  );
};

/**
 * @desc    Get subject by code with details
 * @route   GET /api/v1/admin/subjects/:subCode/:schoolYear
 * @access  Private (Admin)
 */
exports.getSubjectByCode = async (req, res, next) => {
  const { subCode, schoolYear } = req.params;

  const subject = await Subject.getWithDetails(subCode, schoolYear);

  if (!subject) {
    return next(new AppError('Subject not found', 404));
  }

  return ResponseHandler.success(res, subject, 'Subject retrieved successfully');
};

/**
 * @desc    Create new subject
 * @route   POST /api/v1/admin/subjects
 * @access  Private (Admin)
 */
exports.createSubject = async (req, res, next) => {
  const { sub_code, sub_name, teacher_id, yearlevel, school_year } = req.body;

  // Validate subject code format
  if (!Subject.validateCodeFormat(sub_code)) {
    return next(new AppError('Invalid subject code format. Use alphanumeric characters only', 400));
  }

  try {
    const result = await Subject.create({
      sub_code,
      sub_name,
      teacher_id,
      yearlevel,
      school_year
    });

    logger.info(`Subject ${sub_code} created by admin ${req.user.user_id}`);

    return ResponseHandler.created(res, result, 'Subject created successfully');
  } catch (error) {
    return next(new AppError(error.message, 400));
  }
};

/**
 * @desc    Update subject
 * @route   PUT /api/v1/admin/subjects/:subCode/:schoolYear
 * @access  Private (Admin)
 */
exports.updateSubject = async (req, res, next) => {
  const { subCode, schoolYear } = req.params;

  const exists = await Subject.exists(subCode, schoolYear);
  if (!exists) {
    return next(new AppError('Subject not found', 404));
  }

  await Subject.update(subCode, schoolYear, req.body);

  logger.info(`Subject ${subCode} updated by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, null, 'Subject updated successfully');
};

/**
 * @desc    Delete subject
 * @route   DELETE /api/v1/admin/subjects/:subCode/:schoolYear
 * @access  Private (Admin)
 */
exports.deleteSubject = async (req, res, next) => {
  const { subCode, schoolYear } = req.params;

  try {
    await Subject.delete(subCode, schoolYear);
    logger.info(`Subject ${subCode} deleted by admin ${req.user.user_id}`);
    return ResponseHandler.success(res, null, 'Subject deleted successfully');
  } catch (error) {
    return next(new AppError(error.message, 400));
  }
};

/**
 * @desc    Bulk create subjects
 * @route   POST /api/v1/admin/subjects/bulk
 * @access  Private (Admin)
 */
exports.bulkCreateSubjects = async (req, res, next) => {
  const { subjects, school_year } = req.body;

  if (!Array.isArray(subjects) || subjects.length === 0) {
    return next(new AppError('subjects must be a non-empty array', 400));
  }

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const results = await Subject.bulkCreate(subjects, school_year);

  logger.info(`Bulk created ${results.length} subjects by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, results, 'Subjects bulk created');
};

// ==================== GRADING PERIOD MANAGEMENT ====================

/**
 * @desc    Get all grading periods
 * @route   GET /api/v1/admin/grading-periods
 * @access  Private (Admin)
 */
exports.getAllGradingPeriods = async (req, res, next) => {
  const { page = 1, limit = 50, school_year, yearlevel, period_type, is_open } = req.query;

  const filters = {
    school_year,
    yearlevel,
    period_type,
    is_open: is_open === 'true' ? true : is_open === 'false' ? false : undefined,
    limit: parseInt(limit),
    offset: (parseInt(page) - 1) * parseInt(limit)
  };

  const [periods, total] = await Promise.all([
    GradingPeriod.getAll(filters),
    GradingPeriod.count(filters)
  ]);

  return ResponseHandler.paginated(
    res,
    periods,
    { page: parseInt(page), limit: parseInt(limit), total },
    'Grading periods retrieved successfully'
  );
};

/**
 * @desc    Get grading period by ID
 * @route   GET /api/v1/admin/grading-periods/:id
 * @access  Private (Admin)
 */
exports.getGradingPeriodById = async (req, res, next) => {
  const { id } = req.params;

  const period = await GradingPeriod.findById(id);

  if (!period) {
    return next(new AppError('Grading period not found', 404));
  }

  // Get statistics
  const statistics = await GradingPeriod.getStatistics(id);

  return ResponseHandler.success(res, { ...period, statistics }, 'Grading period retrieved successfully');
};

/**
 * @desc    Create grading period
 * @route   POST /api/v1/admin/grading-periods
 * @access  Private (Admin)
 */
exports.createGradingPeriod = async (req, res, next) => {
  try {
    const result = await GradingPeriod.create(req.body);
    logger.info(`Grading period created by admin ${req.user.user_id}`);
    return ResponseHandler.created(res, result, 'Grading period created successfully');
  } catch (error) {
    return next(new AppError(error.message, 400));
  }
};

/**
 * @desc    Update grading period
 * @route   PUT /api/v1/admin/grading-periods/:id
 * @access  Private (Admin)
 */
exports.updateGradingPeriod = async (req, res, next) => {
  const { id } = req.params;

  const period = await GradingPeriod.findById(id);
  if (!period) {
    return next(new AppError('Grading period not found', 404));
  }

  await GradingPeriod.update(id, req.body);

  logger.info(`Grading period ${id} updated by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, null, 'Grading period updated successfully');
};

/**
 * @desc    Delete grading period
 * @route   DELETE /api/v1/admin/grading-periods/:id
 * @access  Private (Admin)
 */
exports.deleteGradingPeriod = async (req, res, next) => {
  const { id } = req.params;

  try {
    await GradingPeriod.delete(id);
    logger.info(`Grading period ${id} deleted by admin ${req.user.user_id}`);
    return ResponseHandler.success(res, null, 'Grading period deleted successfully');
  } catch (error) {
    return next(new AppError(error.message, 400));
  }
};

/**
 * @desc    Open grading period for submissions
 * @route   PUT /api/v1/admin/grading-periods/:id/open
 * @access  Private (Admin)
 */
exports.openGradingPeriod = async (req, res, next) => {
  const { id } = req.params;

  const period = await GradingPeriod.findById(id);
  if (!period) {
    return next(new AppError('Grading period not found', 404));
  }

  await GradingPeriod.open(id);

  logger.info(`Grading period ${id} opened by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, null, 'Grading period opened successfully');
};

/**
 * @desc    Close grading period
 * @route   PUT /api/v1/admin/grading-periods/:id/close
 * @access  Private (Admin)
 */
exports.closeGradingPeriod = async (req, res, next) => {
  const { id } = req.params;

  const period = await GradingPeriod.findById(id);
  if (!period) {
    return next(new AppError('Grading period not found', 404));
  }

  await GradingPeriod.close(id);

  logger.info(`Grading period ${id} closed by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, null, 'Grading period closed and submissions locked');
};

/**
 * @desc    Generate grading periods for school year
 * @route   POST /api/v1/admin/grading-periods/generate
 * @access  Private (Admin)
 */
exports.generateGradingPeriods = async (req, res, next) => {
  const { school_year } = req.body;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const exists = await SchoolYear.exists(school_year);
  if (!exists) {
    return next(new AppError('School year not found', 404));
  }

  const result = await GradingPeriod.generateAllForSchoolYear(school_year);

  logger.info(`Generated ${result.totalGenerated} grading periods for ${school_year} by admin ${req.user.user_id}`);

  return ResponseHandler.success(res, result, 'Grading periods generated successfully');
};

// ==================== SYSTEM STATISTICS ====================

/**
 * @desc    Get system-wide statistics
 * @route   GET /api/v1/admin/statistics
 * @access  Private (Admin)
 */
exports.getSystemStatistics = async (req, res, next) => {
  const { query: dbQuery } = require('../config/database');

  const [
    [totalUsers],
    [activeUsers],
    [totalStudents],
    [enrolledStudents],
    [totalTeachers],
    [totalSchoolYears],
    [totalSections],
    [totalSubjects],
    [totalGrades],
    [usersByRole],
    [studentsByLevel],
    [sectionsByLevel]
  ] = await Promise.all([
    dbQuery('SELECT COUNT(*) as count FROM tblusers'),
    dbQuery('SELECT COUNT(*) as count FROM tblusers WHERE status = "active"'),
    dbQuery('SELECT COUNT(*) as count FROM student_info'),
    dbQuery('SELECT COUNT(*) as count FROM student_info WHERE status_enroll = "Enrolled"'),
    dbQuery('SELECT COUNT(*) as count FROM teacher_info'),
    dbQuery('SELECT COUNT(*) as count FROM school_years'),
    dbQuery('SELECT COUNT(*) as count FROM section_info'),
    dbQuery('SELECT COUNT(*) as count FROM subject_info'),
    dbQuery('SELECT COUNT(*) as count FROM grade_records'),
    dbQuery('SELECT role, COUNT(*) as count FROM tblusers GROUP BY role'),
    dbQuery('SELECT yearlevel, COUNT(*) as count FROM student_info WHERE status_enroll = "Enrolled" GROUP BY yearlevel ORDER BY yearlevel'),
    dbQuery('SELECT yearlevel, COUNT(*) as count FROM section_info GROUP BY yearlevel ORDER BY yearlevel')
  ]);

  return ResponseHandler.success(res, {
    users: {
      total: totalUsers[0].count,
      active: activeUsers[0].count,
      byRole: usersByRole
    },
    students: {
      total: totalStudents[0].count,
      enrolled: enrolledStudents[0].count,
      byLevel: studentsByLevel
    },
    teachers: {
      total: totalTeachers[0].count
    },
    academic: {
      schoolYears: totalSchoolYears[0].count,
      sections: totalSections[0].count,
      sectionsByLevel: sectionsByLevel,
      subjects: totalSubjects[0].count,
      gradeRecords: totalGrades[0].count
    }
  }, 'System statistics retrieved successfully');
};

module.exports = exports;