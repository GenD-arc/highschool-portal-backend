const Teacher = require('../models/Teacher.model');
const Section = require('../models/Section.model');
const Grade = require('../models/Grade.model');
const { query } = require('../config/database');
const AppError = require('../utils/AppError');
const ResponseHandler = require('../utils/ResponseHandler');
const logger = require('../utils/logger');

// ==================== SECTION OVERVIEW ====================

/**
 * @desc    Get adviser's section overview
 * @route   GET /api/v1/advisers/section
 * @access  Private (Adviser)
 */
exports.getSectionOverview = async (req, res, next) => {
  const adviserId = req.user.user_id;
  const { school_year } = req.query;

  // Get adviser's section
  const section = await Teacher.getAdviserSection(adviserId, school_year);

  if (!section) {
    return next(new AppError('No section assigned to this adviser', 404));
  }

  // Get detailed section information
  const sectionDetails = await Section.getWithDetails(section.section_id);

  // Get current grading period info
  const GradingPeriod = require('../models/GradingPeriod.model');
  const openPeriods = await GradingPeriod.getOpen(school_year, section.yearlevel);

  // Get recent achievements
  const [recentAchievements] = await query(
    `SELECT sa.user_id, CONCAT(st.fname, ' ', st.lname) as student_name,
            sa.grading_period, sa.average, sa.achievement
     FROM student_achievements sa
     JOIN student_info st ON sa.user_id = st.user_id
     WHERE st.section_id = ? AND sa.school_year = ?
     ORDER BY sa.period_id DESC, sa.average DESC
     LIMIT 10`,
    [section.section_id, school_year]
  );

  return ResponseHandler.success(
    res,
    {
      section: sectionDetails,
      openGradingPeriods: openPeriods,
      recentAchievements,
      summary: {
        totalStudents: sectionDetails.students.length,
        totalSubjects: sectionDetails.subjects.length,
        capacity: section.max_capacity,
        utilizationRate: ((sectionDetails.students.length / section.max_capacity) * 100).toFixed(2)
      }
    },
    'Section overview retrieved successfully'
  );
};

// ==================== STUDENT MANAGEMENT ====================

/**
 * @desc    Get all students in adviser's section with detailed info
 * @route   GET /api/v1/advisers/students
 * @access  Private (Adviser)
 */
exports.getStudents = async (req, res, next) => {
  const adviserId = req.user.user_id;
  const { school_year } = req.query;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const students = await Teacher.getAdviserStudents(adviserId, school_year);

  // Get grade averages for each student
  const studentsWithGrades = await Promise.all(
    students.map(async (student) => {
      const [gradeAvg] = await query(
        `SELECT 
           ROUND(AVG(final_grade), 2) as overall_average,
           COUNT(DISTINCT period_id) as periods_graded
         FROM grade_records
         WHERE user_id = ? AND school_year = ?`,
        [student.user_id, school_year]
      );

      // Get latest achievement
      const [latestAchievement] = await query(
        `SELECT grading_period, average, achievement
         FROM student_achievements
         WHERE user_id = ? AND school_year = ?
         ORDER BY period_id DESC
         LIMIT 1`,
        [student.user_id, school_year]
      );

      return {
        ...student,
        gradeInfo: gradeAvg[0],
        latestAchievement: latestAchievement[0] || null
      };
    })
  );

  return ResponseHandler.success(
    res,
    {
      students: studentsWithGrades,
      totalStudents: studentsWithGrades.length
    },
    'Students retrieved successfully'
  );
};

/**
 * @desc    Get detailed profile of a student in adviser's section
 * @route   GET /api/v1/advisers/students/:studentId
 * @access  Private (Adviser)
 */
exports.getStudentProfile = async (req, res, next) => {
  const adviserId = req.user.user_id;
  const { studentId } = req.params;
  const { school_year } = req.query;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  // Verify student is in adviser's section
  const section = await Teacher.getAdviserSection(adviserId, school_year);
  
  if (!section) {
    return next(new AppError('No section assigned to this adviser', 404));
  }

  const [students] = await query(
    'SELECT * FROM student_info WHERE user_id = ? AND section_id = ?',
    [studentId, section.section_id]
  );

  if (students.length === 0) {
    return next(new AppError('Student not found in your section', 404));
  }

  const student = students[0];

  // Get all grades
  const [grades] = await query(
    `SELECT g.*, s.sub_name, gp.grading_period, 
            CONCAT(t.fname, ' ', t.lname) as teacher_name
     FROM grade_records g
     JOIN subject_info s ON g.sub_code = s.sub_code AND g.school_year = s.school_year
     JOIN grading_periods gp ON g.period_id = gp.period_id
     LEFT JOIN teacher_info t ON g.teacher_id = t.user_id
     WHERE g.user_id = ? AND g.school_year = ?
     ORDER BY gp.period_id, s.sub_name`,
    [studentId, school_year]
  );

  // Get achievements
  const [achievements] = await query(
    `SELECT * FROM student_achievements
     WHERE user_id = ? AND school_year = ?
     ORDER BY period_id`,
    [studentId, school_year]
  );

  // Calculate statistics
  const [stats] = await query(
    `SELECT 
       COUNT(DISTINCT sub_code) as total_subjects,
       ROUND(AVG(final_grade), 2) as overall_average,
       MAX(final_grade) as highest_grade,
       MIN(final_grade) as lowest_grade,
       SUM(CASE WHEN remarks = 'Failed' THEN 1 ELSE 0 END) as failed_count
     FROM grade_records
     WHERE user_id = ? AND school_year = ?`,
    [studentId, school_year]
  );

  return ResponseHandler.success(
    res,
    {
      student,
      grades,
      achievements,
      statistics: stats[0]
    },
    'Student profile retrieved successfully'
  );
};

// ==================== GRADE REPORTS ====================

/**
 * @desc    Get section grades summary by subject
 * @route   GET /api/v1/advisers/grades/summary
 * @access  Private (Adviser)
 */
exports.getGradesSummary = async (req, res, next) => {
  const adviserId = req.user.user_id;
  const { school_year, period_id } = req.query;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const section = await Teacher.getAdviserSection(adviserId, school_year);
  
  if (!section) {
    return next(new AppError('No section assigned to this adviser', 404));
  }

  let sql = `
    SELECT s.sub_code, s.sub_name,
           COUNT(DISTINCT g.user_id) as students_graded,
           ROUND(AVG(g.final_grade), 2) as average_grade,
           MAX(g.final_grade) as highest_grade,
           MIN(g.final_grade) as lowest_grade,
           SUM(CASE WHEN g.remarks = 'Failed' THEN 1 ELSE 0 END) as failed_count,
           CONCAT(t.fname, ' ', t.lname) as teacher_name
    FROM subject_section_assignments ssa
    JOIN subject_info s ON ssa.sub_code = s.sub_code AND ssa.school_year = s.school_year
    LEFT JOIN grade_records g ON s.sub_code = g.sub_code 
      AND g.section_id = ssa.section_id 
      AND g.school_year = ssa.school_year
    LEFT JOIN teacher_info t ON ssa.teacher_id = t.user_id
    WHERE ssa.section_id = ? AND ssa.school_year = ?
  `;
  
  const params = [section.section_id, school_year];

  if (period_id) {
    sql += ' AND g.period_id = ?';
    params.push(period_id);
  }

  sql += ' GROUP BY s.sub_code ORDER BY s.sub_name';

  const summary = await query(sql, params);

  // Get period info if specified
  let periodInfo = null;
  if (period_id) {
    const GradingPeriod = require('../models/GradingPeriod.model');
    periodInfo = await GradingPeriod.findById(period_id);
  }

  return ResponseHandler.success(
    res,
    {
      section: {
        section_id: section.section_id,
        section_name: section.section_name,
        yearlevel: section.yearlevel
      },
      period: periodInfo,
      summary
    },
    'Grades summary retrieved successfully'
  );
};

/**
 * @desc    Get section performance report
 * @route   GET /api/v1/advisers/reports/performance
 * @access  Private (Adviser)
 */
exports.getPerformanceReport = async (req, res, next) => {
  const adviserId = req.user.user_id;
  const { school_year, period_id } = req.query;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const section = await Teacher.getAdviserSection(adviserId, school_year);
  
  if (!section) {
    return next(new AppError('No section assigned to this adviser', 404));
  }

  // Get students with their averages
  let studentSql = `
    SELECT st.user_id, CONCAT(st.fname, ' ', st.lname) as student_name,
           st.gender, sa.average, sa.achievement, sa.grading_period
    FROM student_info st
    LEFT JOIN student_achievements sa ON st.user_id = sa.user_id 
      AND sa.school_year = ?
  `;
  
  const studentParams = [school_year];

  if (period_id) {
    studentSql += ' AND sa.period_id = ?';
    studentParams.push(period_id);
  }

  studentSql += ` WHERE st.section_id = ? AND st.status_enroll = 'Enrolled'
                  ORDER BY sa.average DESC`;
  studentParams.push(section.section_id);

  const [students] = await query(studentSql, studentParams);

  // Get achievement distribution
  const [achievementDist] = await query(
    `SELECT achievement, COUNT(*) as count
     FROM student_achievements sa
     JOIN student_info st ON sa.user_id = st.user_id
     WHERE st.section_id = ? AND sa.school_year = ?
     ${period_id ? 'AND sa.period_id = ?' : ''}
     GROUP BY achievement`,
    period_id 
      ? [section.section_id, school_year, period_id]
      : [section.section_id, school_year]
  );

  // Get grade distribution
  const [gradeDist] = await query(
    `SELECT 
       CASE 
         WHEN final_grade >= 98 THEN '98-100'
         WHEN final_grade >= 95 THEN '95-97'
         WHEN final_grade >= 90 THEN '90-94'
         WHEN final_grade >= 85 THEN '85-89'
         WHEN final_grade >= 80 THEN '80-84'
         ELSE 'Below 80'
       END as grade_range,
       COUNT(*) as count
     FROM grade_records g
     JOIN student_info st ON g.user_id = st.user_id
     WHERE st.section_id = ? AND g.school_year = ?
     ${period_id ? 'AND g.period_id = ?' : ''}
     GROUP BY grade_range
     ORDER BY MIN(final_grade) DESC`,
    period_id 
      ? [section.section_id, school_year, period_id]
      : [section.section_id, school_year]
  );

  // Get subject performance
  const [subjectPerf] = await query(
    `SELECT s.sub_name, 
            ROUND(AVG(g.final_grade), 2) as average,
            COUNT(DISTINCT g.user_id) as students_graded
     FROM grade_records g
     JOIN subject_info s ON g.sub_code = s.sub_code AND g.school_year = s.school_year
     JOIN student_info st ON g.user_id = st.user_id
     WHERE st.section_id = ? AND g.school_year = ?
     ${period_id ? 'AND g.period_id = ?' : ''}
     GROUP BY s.sub_code
     ORDER BY average DESC`,
    period_id 
      ? [section.section_id, school_year, period_id]
      : [section.section_id, school_year]
  );

  return ResponseHandler.success(
    res,
    {
      section: {
        section_id: section.section_id,
        section_name: section.section_name,
        yearlevel: section.yearlevel
      },
      students,
      achievementDistribution: achievementDist,
      gradeDistribution: gradeDist,
      subjectPerformance: subjectPerf,
      summary: {
        totalStudents: students.length,
        withHonors: students.filter(s => s.achievement && s.achievement !== '----').length,
        averageGrade: students.reduce((sum, s) => sum + (parseFloat(s.average) || 0), 0) / students.length || 0
      }
    },
    'Performance report retrieved successfully'
  );
};

// ==================== ACHIEVEMENTS ====================

/**
 * @desc    Get students with honors in adviser's section
 * @route   GET /api/v1/advisers/honors
 * @access  Private (Adviser)
 */
exports.getStudentsWithHonors = async (req, res, next) => {
  const adviserId = req.user.user_id;
  const { school_year, period_id } = req.query;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const section = await Teacher.getAdviserSection(adviserId, school_year);
  
  if (!section) {
    return next(new AppError('No section assigned to this adviser', 404));
  }

  let sql = `
    SELECT sa.user_id, CONCAT(st.fname, ' ', st.lname) as student_name,
           sa.grading_period, sa.average, sa.achievement,
           sa.total_subjects, sa.graded_subjects
    FROM student_achievements sa
    JOIN student_info st ON sa.user_id = st.user_id
    WHERE st.section_id = ? AND sa.school_year = ?
      AND sa.achievement != '----'
  `;
  
  const params = [section.section_id, school_year];

  if (period_id) {
    sql += ' AND sa.period_id = ?';
    params.push(period_id);
  }

  sql += ' ORDER BY sa.average DESC';

  const [honorsStudents] = await query(sql, params);

  // Group by achievement level
  const grouped = {
    'With Highest Honors': honorsStudents.filter(s => s.achievement === 'With Highest Honors'),
    'With High Honors': honorsStudents.filter(s => s.achievement === 'With High Honors'),
    'With Honors': honorsStudents.filter(s => s.achievement === 'With Honors')
  };

  return ResponseHandler.success(
    res,
    {
      section: {
        section_id: section.section_id,
        section_name: section.section_name,
        yearlevel: section.yearlevel
      },
      honorsStudents,
      groupedByLevel: grouped,
      summary: {
        totalWithHonors: honorsStudents.length,
        highestHonors: grouped['With Highest Honors'].length,
        highHonors: grouped['With High Honors'].length,
        honors: grouped['With Honors'].length
      }
    },
    'Students with honors retrieved successfully'
  );
};

// ==================== ANALYTICS ====================

/**
 * @desc    Get section analytics and trends
 * @route   GET /api/v1/advisers/analytics
 * @access  Private (Adviser)
 */
exports.getSectionAnalytics = async (req, res, next) => {
  const adviserId = req.user.user_id;
  const { school_year } = req.query;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const section = await Teacher.getAdviserSection(adviserId, school_year);
  
  if (!section) {
    return next(new AppError('No section assigned to this adviser', 404));
  }

  // Get grade trends across periods
  const [gradeTrends] = await query(
    `SELECT gp.grading_period, 
            ROUND(AVG(sa.average), 2) as section_average,
            COUNT(DISTINCT sa.user_id) as students_graded,
            SUM(CASE WHEN sa.achievement != '----' THEN 1 ELSE 0 END) as with_honors
     FROM grading_periods gp
     LEFT JOIN student_achievements sa ON gp.period_id = sa.period_id 
       AND sa.school_year = gp.school_year
     LEFT JOIN student_info st ON sa.user_id = st.user_id
     WHERE gp.school_year = ? AND gp.yearlevel = ?
       AND (st.section_id = ? OR st.section_id IS NULL)
     GROUP BY gp.period_id
     ORDER BY gp.period_id`,
    [school_year, section.yearlevel, section.section_id]
  );

  // Get subject difficulty analysis (subjects with lowest averages)
  const [difficultSubjects] = await query(
    `SELECT s.sub_name, 
            ROUND(AVG(g.final_grade), 2) as average,
            COUNT(DISTINCT g.user_id) as students,
            SUM(CASE WHEN g.remarks = 'Failed' THEN 1 ELSE 0 END) as failures
     FROM grade_records g
     JOIN subject_info s ON g.sub_code = s.sub_code AND g.school_year = s.school_year
     JOIN student_info st ON g.user_id = st.user_id
     WHERE st.section_id = ? AND g.school_year = ?
     GROUP BY s.sub_code
     ORDER BY average ASC
     LIMIT 5`,
    [section.section_id, school_year]
  );

  // Get top performers
  const [topPerformers] = await query(
    `SELECT CONCAT(st.fname, ' ', st.lname) as student_name,
            ROUND(AVG(g.final_grade), 2) as average
     FROM student_info st
     JOIN grade_records g ON st.user_id = g.user_id
     WHERE st.section_id = ? AND g.school_year = ? AND st.status_enroll = 'Enrolled'
     GROUP BY st.user_id
     HAVING average IS NOT NULL
     ORDER BY average DESC
     LIMIT 5`,
    [section.section_id, school_year]
  );

  // Get students needing attention (below 85 average)
  const [needingAttention] = await query(
    `SELECT CONCAT(st.fname, ' ', st.lname) as student_name,
            st.user_id,
            ROUND(AVG(g.final_grade), 2) as average,
            SUM(CASE WHEN g.remarks = 'Failed' THEN 1 ELSE 0 END) as failed_subjects
     FROM student_info st
     JOIN grade_records g ON st.user_id = g.user_id
     WHERE st.section_id = ? AND g.school_year = ? AND st.status_enroll = 'Enrolled'
     GROUP BY st.user_id
     HAVING average < 85 OR failed_subjects > 0
     ORDER BY average ASC`,
    [section.section_id, school_year]
  );

  return ResponseHandler.success(
    res,
    {
      section: {
        section_id: section.section_id,
        section_name: section.section_name,
        yearlevel: section.yearlevel
      },
      gradeTrends,
      difficultSubjects,
      topPerformers,
      needingAttention
    },
    'Section analytics retrieved successfully'
  );
};

// ==================== SUBJECT-SPECIFIC VIEWS ====================

/**
 * @desc    Get grades for a specific subject in adviser's section
 * @route   GET /api/v1/advisers/subjects/:subCode/grades
 * @access  Private (Adviser)
 */
exports.getSubjectGrades = async (req, res, next) => {
  const adviserId = req.user.user_id;
  const { subCode } = req.params;
  const { school_year, period_id } = req.query;

  if (!school_year) {
    return next(new AppError('school_year is required', 400));
  }

  const section = await Teacher.getAdviserSection(adviserId, school_year);
  
  if (!section) {
    return next(new AppError('No section assigned to this adviser', 404));
  }

  // Get subject info
  const Subject = require('../models/Subject.model');
  const subject = await Subject.findByCode(subCode, school_year);

  if (!subject) {
    return next(new AppError('Subject not found', 404));
  }

  let sql = `
    SELECT st.user_id, CONCAT(st.fname, ' ', st.lname) as student_name,
           g.final_grade, g.remarks, g.grading_period,
           gp.period_id
    FROM student_info st
    LEFT JOIN grade_records g ON st.user_id = g.user_id 
      AND g.sub_code = ? AND g.school_year = ?
    LEFT JOIN grading_periods gp ON g.period_id = gp.period_id
    WHERE st.section_id = ? AND st.status_enroll = 'Enrolled'
  `;
  
  const params = [subCode, school_year, section.section_id];

  if (period_id) {
    sql += ' AND g.period_id = ?';
    params.push(period_id);
  }

  sql += ' ORDER BY st.lname, st.fname, gp.period_id';

  const [grades] = await query(sql, params);

  // Calculate statistics
  const graded = grades.filter(g => g.final_grade !== null);
  const statistics = {
    totalStudents: grades.length,
    studentsGraded: graded.length,
    average: graded.length > 0 
      ? (graded.reduce((sum, g) => sum + g.final_grade, 0) / graded.length).toFixed(2)
      : 0,
    highest: graded.length > 0 ? Math.max(...graded.map(g => g.final_grade)) : 0,
    lowest: graded.length > 0 ? Math.min(...graded.map(g => g.final_grade)) : 0,
    failed: graded.filter(g => g.remarks === 'Failed').length
  };

  return ResponseHandler.success(
    res,
    {
      subject,
      section: {
        section_id: section.section_id,
        section_name: section.section_name
      },
      grades,
      statistics
    },
    'Subject grades retrieved successfully'
  );
};

module.exports = exports;