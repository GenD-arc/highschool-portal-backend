const db = require('../config/database');
const logger = require('../config/logger');
const {
  successResponse,
  errorResponse,
  calculateAverage,
  calculateAchievement,
  isGradingPeriodOpen
} = require('../utils/helpers');

/**
 * @desc    Submit grades for a subject/section/period
 * @route   POST /api/v1/grades/submit
 * @access  Private (Teacher, Adviser)
 */
exports.submitGrades = async (req, res, next) => {
  try {
    const { sub_code, section_id, period_id, school_year, grades } = req.body;
    const teacher_id = req.user.id;

    // Verify teacher teaches this subject to this section
    const [assignments] = await db.pool.query(
      `SELECT * FROM subject_section_assignments 
       WHERE sub_code = ? AND section_id = ? AND teacher_id = ? AND school_year = ?`,
      [sub_code, section_id, teacher_id, school_year]
    );

    if (!assignments || assignments.length === 0) {
      return res.status(403).json(
        errorResponse('You are not assigned to teach this subject to this section', 403)
      );
    }

    // Get grading period info
    const [periods] = await db.pool.query(
      'SELECT * FROM grading_periods WHERE period_id = ? AND school_year = ?',
      [period_id, school_year]
    );

    if (!periods || periods.length === 0) {
      return res.status(404).json(
        errorResponse('Grading period not found', 404)
      );
    }

    const gradingPeriod = periods[0];

    // Check if grading period is open
    if (!gradingPeriod.is_open) {
      // Check if there's an approved reattempt request
      const [reattempts] = await db.pool.query(
        `SELECT * FROM reattempt_requests 
         WHERE sub_code = ? AND section_id = ? AND period_id = ? AND teacher_id = ?
         AND status = 'Approved' AND expires_at > NOW()`,
        [sub_code, section_id, period_id, teacher_id]
      );

      if (!reattempts || reattempts.length === 0) {
        return res.status(400).json(
          errorResponse('Grading period is not open for submissions', 400)
        );
      }
    }

    // Check if grades already submitted
    const [existingSubmission] = await db.pool.query(
      `SELECT * FROM grade_submissions 
       WHERE sub_code = ? AND section_id = ? AND period_id = ? AND teacher_id = ? AND school_year = ?`,
      [sub_code, section_id, period_id, teacher_id, school_year]
    );

    if (existingSubmission && existingSubmission.length > 0 && !existingSubmission[0].can_edit) {
      return res.status(400).json(
        errorResponse('Grades already submitted and cannot be edited', 400)
      );
    }

    // Get section info
    const [sections] = await db.pool.query(
      'SELECT yearlevel FROM section_info WHERE section_id = ?',
      [section_id]
    );

    const yearlevel = sections[0].yearlevel;

    // Start transaction
    await db.transaction(async (connection) => {
      let submission_id;

      if (existingSubmission && existingSubmission.length > 0) {
        // Update existing submission
        submission_id = existingSubmission[0].submission_id;
        await connection.query(
          `UPDATE grade_submissions 
           SET submission_count = submission_count + 1, submitted_at = NOW(), can_edit = 0
           WHERE submission_id = ?`,
          [submission_id]
        );

        // Delete old grade records
        await connection.query(
          `DELETE FROM grade_records 
           WHERE sub_code = ? AND section_id = ? AND period_id = ? AND teacher_id = ? AND school_year = ?`,
          [sub_code, section_id, period_id, teacher_id, school_year]
        );
      } else {
        // Create new submission
        const [result] = await connection.query(
          `INSERT INTO grade_submissions (sub_code, section_id, teacher_id, school_year, period_id, can_edit)
           VALUES (?, ?, ?, ?, ?, 0)`,
          [sub_code, section_id, teacher_id, school_year, period_id]
        );
        submission_id = result.insertId;
      }

      // Insert grade records
      for (const grade of grades) {
        await connection.query(
          `INSERT INTO grade_records 
           (user_id, sub_code, teacher_id, section_id, yearlevel, school_year, period_id, grading_period, final_grade, remarks, submission_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            grade.user_id,
            sub_code,
            teacher_id,
            section_id,
            yearlevel,
            school_year,
            period_id,
            gradingPeriod.grading_period,
            grade.final_grade,
            grade.remarks || (grade.final_grade >= 75 ? 'Passed' : 'Failed'),
            submission_id
          ]
        );
      }

      // Calculate and update achievements for affected students
      for (const grade of grades) {
        await calculateAndUpdateAchievement(
          connection,
          grade.user_id,
          school_year,
          yearlevel,
          period_id,
          gradingPeriod.grading_period
        );
      }

      // Mark reattempt request as completed if applicable
      await connection.query(
        `UPDATE reattempt_requests 
         SET status = 'Completed' 
         WHERE sub_code = ? AND section_id = ? AND period_id = ? AND teacher_id = ? AND status = 'Approved'`,
        [sub_code, section_id, period_id, teacher_id]
      );
    });

    logger.info(`Grades submitted by ${teacher_id} for ${sub_code} - Section ${section_id} - Period ${period_id}`);

    res.status(200).json(
      successResponse('Grades submitted successfully')
    );
  } catch (error) {
    logger.error('Submit grades error:', error);
    next(error);
  }
};

/**
 * Helper function to calculate and update student achievement
 */
async function calculateAndUpdateAchievement(connection, user_id, school_year, yearlevel, period_id, grading_period) {
  // Get all grades for this student in this period
  const [grades] = await connection.query(
    `SELECT final_grade FROM grade_records 
     WHERE user_id = ? AND school_year = ? AND yearlevel = ? AND period_id = ?`,
    [user_id, school_year, yearlevel, period_id]
  );

  // Get total subjects for this year level
  const [subjects] = await connection.query(
    `SELECT COUNT(*) as total FROM subject_info WHERE yearlevel = ? AND school_year = ?`,
    [yearlevel, school_year]
  );

  const total_subjects = subjects[0].total;
  const graded_subjects = grades.length;

  let average = null;
  let achievement = '----';

  if (graded_subjects > 0) {
    const gradeValues = grades.map(g => parseFloat(g.final_grade));
    average = calculateAverage(gradeValues);
    
    if (graded_subjects === total_subjects) {
      achievement = calculateAchievement(average);
    }
  }

  // Check if achievement record exists
  const [existing] = await connection.query(
    `SELECT achievement_id FROM student_achievements 
     WHERE user_id = ? AND school_year = ? AND yearlevel = ? AND grading_period = ?`,
    [user_id, school_year, yearlevel, grading_period]
  );

  if (existing && existing.length > 0) {
    // Update existing
    await connection.query(
      `UPDATE student_achievements 
       SET average = ?, achievement = ?, total_subjects = ?, graded_subjects = ?
       WHERE achievement_id = ?`,
      [average, achievement, total_subjects, graded_subjects, existing[0].achievement_id]
    );
  } else {
    // Insert new
    await connection.query(
      `INSERT INTO student_achievements 
       (user_id, school_year, yearlevel, period_id, grading_period, average, achievement, total_subjects, graded_subjects)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [user_id, school_year, yearlevel, period_id, grading_period, average, achievement, total_subjects, graded_subjects]
    );
  }
}

/**
 * @desc    Get grades for a subject/section/period
 * @route   GET /api/v1/grades
 * @access  Private (Teacher, Adviser, Admin)
 */
exports.getGrades = async (req, res, next) => {
  try {
    const { sub_code, section_id, period_id, school_year, user_id } = req.query;

    let whereConditions = [];
    let queryParams = [];

    if (sub_code) {
      whereConditions.push('gr.sub_code = ?');
      queryParams.push(sub_code);
    }

    if (section_id) {
      whereConditions.push('gr.section_id = ?');
      queryParams.push(section_id);
    }

    if (period_id) {
      whereConditions.push('gr.period_id = ?');
      queryParams.push(period_id);
    }

    if (school_year) {
      whereConditions.push('gr.school_year = ?');
      queryParams.push(school_year);
    }

    if (user_id) {
      whereConditions.push('gr.user_id = ?');
      queryParams.push(user_id);
    }

    if (whereConditions.length === 0) {
      return res.status(400).json(
        errorResponse('At least one filter parameter is required', 400)
      );
    }

    const [grades] = await db.pool.query(
      `SELECT gr.*, 
              si.fname, si.lname, si.mname,
              sub.sub_name,
              sec.section_name,
              t.fname as teacher_fname, t.lname as teacher_lname
       FROM grade_records gr
       LEFT JOIN student_info si ON gr.user_id = si.user_id
       LEFT JOIN subject_info sub ON gr.sub_code = sub.sub_code AND gr.school_year = sub.school_year
       LEFT JOIN section_info sec ON gr.section_id = sec.section_id
       LEFT JOIN teacher_info t ON gr.teacher_id = t.user_id
       WHERE ${whereConditions.join(' AND ')}
       ORDER BY si.lname, si.fname`,
      queryParams
    );

    res.status(200).json(
      successResponse('Grades retrieved successfully', grades)
    );
  } catch (error) {
    logger.error('Get grades error:', error);
    next(error);
  }
};

/**
 * @desc    Update a single grade
 * @route   PUT /api/v1/grades/:gradeId
 * @access  Private (Teacher, Adviser, Admin)
 */
exports.updateGrade = async (req, res, next) => {
  try {
    const { gradeId } = req.params;
    const { final_grade, remarks } = req.body;
    const teacher_id = req.user.id;

    // Get grade record
    const [grades] = await db.pool.query(
      'SELECT * FROM grade_records WHERE grade_id = ?',
      [gradeId]
    );

    if (!grades || grades.length === 0) {
      return res.status(404).json(
        errorResponse('Grade record not found', 404)
      );
    }

    const grade = grades[0];

    // Check if user is authorized (admin or the teacher who submitted)
    if (req.user.role !== 'Admin' && grade.teacher_id !== teacher_id) {
      return res.status(403).json(
        errorResponse('Not authorized to update this grade', 403)
      );
    }

    // Check if can edit
    if (grade.submission_id) {
      const [submissions] = await db.pool.query(
        'SELECT can_edit FROM grade_submissions WHERE submission_id = ?',
        [grade.submission_id]
      );

      if (!submissions[0].can_edit && req.user.role !== 'Admin') {
        return res.status(403).json(
          errorResponse('Grade submission is locked and cannot be edited', 403)
        );
      }
    }

    // Update grade
    await db.pool.query(
      'UPDATE grade_records SET final_grade = ?, remarks = ? WHERE grade_id = ?',
      [final_grade, remarks || (final_grade >= 75 ? 'Passed' : 'Failed'), gradeId]
    );

    // Recalculate achievement
    await db.transaction(async (connection) => {
      await calculateAndUpdateAchievement(
        connection,
        grade.user_id,
        grade.school_year,
        grade.yearlevel,
        grade.period_id,
        grade.grading_period
      );
    });

    logger.info(`Grade ${gradeId} updated by ${teacher_id}`);

    res.status(200).json(
      successResponse('Grade updated successfully')
    );
  } catch (error) {
    logger.error('Update grade error:', error);
    next(error);
  }
};

/**
 * @desc    Delete grade record
 * @route   DELETE /api/v1/grades/:gradeId
 * @access  Private/Admin
 */
exports.deleteGrade = async (req, res, next) => {
  try {
    const { gradeId } = req.params;

    // Get grade info before deletion
    const [grades] = await db.pool.query(
      'SELECT user_id, school_year, yearlevel, period_id, grading_period FROM grade_records WHERE grade_id = ?',
      [gradeId]
    );

    if (!grades || grades.length === 0) {
      return res.status(404).json(
        errorResponse('Grade record not found', 404)
      );
    }

    const grade = grades[0];

    // Delete grade
    await db.pool.query('DELETE FROM grade_records WHERE grade_id = ?', [gradeId]);

    // Recalculate achievement
    await db.transaction(async (connection) => {
      await calculateAndUpdateAchievement(
        connection,
        grade.user_id,
        grade.school_year,
        grade.yearlevel,
        grade.period_id,
        grade.grading_period
      );
    });

    logger.info(`Grade ${gradeId} deleted`);

    res.status(200).json(
      successResponse('Grade deleted successfully')
    );
  } catch (error) {
    logger.error('Delete grade error:', error);
    next(error);
  }
};

/**
 * @desc    Get submission status
 * @route   GET /api/v1/grades/submissions
 * @access  Private (Teacher, Adviser)
 */
exports.getSubmissions = async (req, res, next) => {
  try {
    const { school_year, period_id, teacher_id } = req.query;
    const userId = req.user.id;

    let whereConditions = [];
    let queryParams = [];

    // If not admin, only show user's own submissions
    if (req.user.role !== 'Admin') {
      whereConditions.push('gs.teacher_id = ?');
      queryParams.push(userId);
    } else if (teacher_id) {
      whereConditions.push('gs.teacher_id = ?');
      queryParams.push(teacher_id);
    }

    if (school_year) {
      whereConditions.push('gs.school_year = ?');
      queryParams.push(school_year);
    }

    if (period_id) {
      whereConditions.push('gs.period_id = ?');
      queryParams.push(period_id);
    }

    const whereClause = whereConditions.length > 0
      ? `WHERE ${whereConditions.join(' AND ')}`
      : '';

    const [submissions] = await db.pool.query(
      `SELECT gs.*, 
              sub.sub_name,
              sec.section_name,
              gp.grading_period,
              t.fname as teacher_fname, t.lname as teacher_lname
       FROM grade_submissions gs
       LEFT JOIN subject_info sub ON gs.sub_code = sub.sub_code AND gs.school_year = sub.school_year
       LEFT JOIN section_info sec ON gs.section_id = sec.section_id
       LEFT JOIN grading_periods gp ON gs.period_id = gp.period_id
       LEFT JOIN teacher_info t ON gs.teacher_id = t.user_id
       ${whereClause}
       ORDER BY gs.submitted_at DESC`,
      queryParams
    );

    res.status(200).json(
      successResponse('Submissions retrieved successfully', submissions)
    );
  } catch (error) {
    logger.error('Get submissions error:', error);
    next(error);
  }
};

/**
 * @desc    Enable grade editing
 * @route   PUT /api/v1/grades/submissions/:submissionId/enable-edit
 * @access  Private/Admin
 */
exports.enableGradeEdit = async (req, res, next) => {
  try {
    const { submissionId } = req.params;

    await db.pool.query(
      'UPDATE grade_submissions SET can_edit = 1 WHERE submission_id = ?',
      [submissionId]
    ); 

    logger.info(`Grade editing enabled for submission ${submissionId}`);

    res.status(200).json(
      successResponse('Grade editing enabled successfully')
    );
  } catch (error) {
    logger.error('Enable grade edit error:', error);
    next(error);
  }
};

module.exports = exports;
