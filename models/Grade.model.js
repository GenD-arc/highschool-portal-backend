const { query, transaction } = require('../config/database');

class Grade {
  // ==================== TEACHER OPERATIONS ====================
  
  /**
   * Submit grades for a specific subject, section, and grading period
   * @param {Object} gradeData - { teacher_id, sub_code, section_id, school_year, period_id, grades: [{user_id, final_grade, remarks}] }
   */
  static async submitGrades(gradeData) {
    const { teacher_id, sub_code, section_id, school_year, period_id, grades } = gradeData;

    return await transaction(async (connection) => {
      // Check if grading period is open
      const periodCheck = await connection.execute(
        'SELECT is_open, grading_period, yearlevel FROM grading_periods WHERE period_id = ? AND school_year = ?',
        [period_id, school_year]
      );

      if (periodCheck[0].length === 0) {
        throw new Error('Grading period not found');
      }

      if (!periodCheck[0][0].is_open) {
        throw new Error('Grading period is not open for grade submission');
      }

      const gradingPeriod = periodCheck[0][0].grading_period;
      const yearlevel = periodCheck[0][0].yearlevel;

      // Check if already submitted
      const submissionCheck = await connection.execute(
        `SELECT submission_id FROM grade_submissions 
         WHERE sub_code = ? AND section_id = ? AND teacher_id = ? 
         AND school_year = ? AND period_id = ?`,
        [sub_code, section_id, teacher_id, school_year, period_id]
      );

      let submissionId;

      if (submissionCheck[0].length > 0) {
        // Already submitted, check if can edit
        const existingSubmission = submissionCheck[0][0];
        const canEditCheck = await connection.execute(
          'SELECT can_edit FROM grade_submissions WHERE submission_id = ?',
          [existingSubmission.submission_id]
        );

        if (!canEditCheck[0][0].can_edit) {
          throw new Error('Cannot edit grades. Submission is locked. Request a reattempt if needed.');
        }

        submissionId = existingSubmission.submission_id;
      } else {
        // Create new submission record
        const submissionResult = await connection.execute(
          `INSERT INTO grade_submissions 
           (sub_code, section_id, teacher_id, school_year, period_id, submission_count, can_edit) 
           VALUES (?, ?, ?, ?, ?, 1, 0)`,
          [sub_code, section_id, teacher_id, school_year, period_id]
        );
        submissionId = submissionResult[0].insertId;
      }

      // Insert or update grades
      for (const grade of grades) {
        const { user_id, final_grade, remarks } = grade;

        // Check if grade already exists
        const existingGrade = await connection.execute(
          `SELECT grade_id FROM grade_records 
           WHERE user_id = ? AND sub_code = ? AND school_year = ? AND period_id = ?`,
          [user_id, sub_code, school_year, period_id]
        );

        if (existingGrade[0].length > 0) {
          // Update existing grade
          await connection.execute(
            `UPDATE grade_records 
             SET final_grade = ?, remarks = ?, submission_id = ?
             WHERE grade_id = ?`,
            [final_grade, remarks || 'Passed', submissionId, existingGrade[0][0].grade_id]
          );
        } else {
          // Insert new grade
          await connection.execute(
            `INSERT INTO grade_records 
             (user_id, sub_code, teacher_id, section_id, yearlevel, school_year, 
              period_id, grading_period, final_grade, remarks, submission_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [user_id, sub_code, teacher_id, section_id, yearlevel, school_year, 
             period_id, gradingPeriod, final_grade, remarks || 'Passed', submissionId]
          );
        }
      }

      return { submissionId, gradesSubmitted: grades.length };
    });
  }

  /**
   * Get teacher's assigned subjects and sections
   */
  static async getTeacherAssignments(teacherId, schoolYear = null) {
    let sql = `
      SELECT ssa.sub_code, s.sub_name, ssa.section_id, sec.section_name, 
             ssa.yearlevel, ssa.school_year,
             COUNT(DISTINCT st.user_id) as student_count
      FROM subject_section_assignments ssa
      JOIN subject_info s ON ssa.sub_code = s.sub_code
      JOIN section_info sec ON ssa.section_id = sec.section_id
      LEFT JOIN student_info st ON st.section_id = ssa.section_id AND st.status_enroll = 'Enrolled'
      WHERE ssa.teacher_id = ?
    `;
    const params = [teacherId];

    if (schoolYear) {
      sql += ' AND ssa.school_year = ?';
      params.push(schoolYear);
    }

    sql += ' GROUP BY ssa.sub_code, ssa.section_id ORDER BY s.sub_name, sec.section_name';

    return await query(sql, params);
  }

  /**
   * Check if teacher can submit grades for a subject/section
   */
  static async canSubmitGrades(teacherId, subCode, sectionId, periodId, schoolYear) {
    // Check if teacher is assigned to this subject-section
    const assignmentCheck = await query(
      `SELECT id FROM subject_section_assignments 
       WHERE teacher_id = ? AND sub_code = ? AND section_id = ? AND school_year = ?`,
      [teacherId, subCode, sectionId, schoolYear]
    );

    if (assignmentCheck.length === 0) {
      return { canSubmit: false, reason: 'You are not assigned to this subject-section' };
    }

    // Check if grading period is open
    const periodCheck = await query(
      'SELECT is_open FROM grading_periods WHERE period_id = ? AND school_year = ?',
      [periodId, schoolYear]
    );

    if (periodCheck.length === 0) {
      return { canSubmit: false, reason: 'Grading period not found' };
    }

    if (!periodCheck[0].is_open) {
      return { canSubmit: false, reason: 'Grading period is closed' };
    }

    // Check if already submitted and locked
    const submissionCheck = await query(
      `SELECT can_edit FROM grade_submissions 
       WHERE sub_code = ? AND section_id = ? AND teacher_id = ? 
       AND school_year = ? AND period_id = ?`,
      [subCode, sectionId, teacherId, schoolYear, periodId]
    );

    if (submissionCheck.length > 0 && !submissionCheck[0].can_edit) {
      return { canSubmit: false, reason: 'Grades already submitted and locked' };
    }

    return { canSubmit: true };
  }

  /**
   * Get students in a section for grade submission
   */
  static async getStudentsForGrading(sectionId, subCode, periodId, schoolYear) {
    const sql = `
      SELECT s.user_id, s.fname, s.lname, s.mname, s.yearlevel,
             g.grade_id, g.final_grade, g.remarks
      FROM student_info s
      LEFT JOIN grade_records g ON s.user_id = g.user_id 
        AND g.sub_code = ? AND g.period_id = ? AND g.school_year = ?
      WHERE s.section_id = ? AND s.status_enroll = 'Enrolled'
      ORDER BY s.lname, s.fname
    `;
    return await query(sql, [subCode, periodId, schoolYear, sectionId]);
  }

  /**
   * Get submission history for a teacher
   */
  static async getSubmissionHistory(teacherId, schoolYear = null) {
    let sql = `
      SELECT gs.submission_id, gs.sub_code, s.sub_name, gs.section_id, 
             sec.section_name, gs.school_year, gs.period_id, gp.grading_period,
             gs.submission_count, gs.submitted_at, gs.can_edit,
             COUNT(gr.grade_id) as grades_count
      FROM grade_submissions gs
      JOIN subject_info s ON gs.sub_code = s.sub_code
      JOIN section_info sec ON gs.section_id = sec.section_id
      JOIN grading_periods gp ON gs.period_id = gp.period_id
      LEFT JOIN grade_records gr ON gs.submission_id = gr.submission_id
      WHERE gs.teacher_id = ?
    `;
    const params = [teacherId];

    if (schoolYear) {
      sql += ' AND gs.school_year = ?';
      params.push(schoolYear);
    }

    sql += ' GROUP BY gs.submission_id ORDER BY gs.submitted_at DESC';

    return await query(sql, params);
  }

  // ==================== ADMIN OPERATIONS ====================

  /**
   * Get all grades with filters (Admin view)
   */
  static async getAllGrades(filters = {}) {
    let sql = `
      SELECT g.grade_id, g.user_id, CONCAT(st.fname, ' ', st.lname) as student_name,
             g.sub_code, s.sub_name, g.final_grade, g.remarks, g.grading_period,
             g.yearlevel, g.school_year, sec.section_name,
             CONCAT(t.fname, ' ', t.lname) as teacher_name
      FROM grade_records g
      JOIN student_info st ON g.user_id = st.user_id
      JOIN subject_info s ON g.sub_code = s.sub_code
      LEFT JOIN section_info sec ON g.section_id = sec.section_id
      LEFT JOIN teacher_info t ON g.teacher_id = t.user_id
      WHERE 1=1
    `;
    const params = [];

    if (filters.school_year) {
      sql += ' AND g.school_year = ?';
      params.push(filters.school_year);
    }

    if (filters.yearlevel) {
      sql += ' AND g.yearlevel = ?';
      params.push(filters.yearlevel);
    }

    if (filters.section_id) {
      sql += ' AND g.section_id = ?';
      params.push(filters.section_id);
    }

    if (filters.period_id) {
      sql += ' AND g.period_id = ?';
      params.push(filters.period_id);
    }

    if (filters.student_id) {
      sql += ' AND g.user_id = ?';
      params.push(filters.student_id);
    }

    sql += ' ORDER BY g.school_year DESC, g.period_id, st.lname, st.fname';

    if (filters.limit && filters.offset !== undefined) {
      sql += ' LIMIT ? OFFSET ?';
      params.push(parseInt(filters.limit), parseInt(filters.offset));
    }

    return await query(sql, params);
  }

  /**
   * Count grades with filters
   */
  static async countGrades(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM grade_records g WHERE 1=1';
    const params = [];

    if (filters.school_year) {
      sql += ' AND g.school_year = ?';
      params.push(filters.school_year);
    }

    if (filters.yearlevel) {
      sql += ' AND g.yearlevel = ?';
      params.push(filters.yearlevel);
    }

    if (filters.section_id) {
      sql += ' AND g.section_id = ?';
      params.push(filters.section_id);
    }

    if (filters.period_id) {
      sql += ' AND g.period_id = ?';
      params.push(filters.period_id);
    }

    if (filters.student_id) {
      sql += ' AND g.user_id = ?';
      params.push(filters.student_id);
    }

    const results = await query(sql, params);
    return results[0].total;
  }

  /**
   * Delete grade record (Admin only)
   */
  static async deleteGrade(gradeId) {
    const sql = 'DELETE FROM grade_records WHERE grade_id = ?';
    return await query(sql, [gradeId]);
  }

  /**
   * Update single grade (Admin only)
   */
  static async updateGrade(gradeId, finalGrade, remarks) {
    const sql = `
      UPDATE grade_records 
      SET final_grade = ?, remarks = ?
      WHERE grade_id = ?
    `;
    return await query(sql, [finalGrade, remarks, gradeId]);
  }

  // ==================== ACHIEVEMENT CALCULATION ====================

  /**
   * Calculate and update student achievements for a grading period
   */
  static async calculateAchievements(studentId, schoolYear, periodId) {
    return await transaction(async (connection) => {
      // Get all grades for this student in this period
      const grades = await connection.execute(
        `SELECT final_grade, grading_period, yearlevel 
         FROM grade_records 
         WHERE user_id = ? AND school_year = ? AND period_id = ?`,
        [studentId, schoolYear, periodId]
      );

      if (grades[0].length === 0) {
        return null;
      }

      const gradesList = grades[0];
      const totalSubjects = gradesList.length;
      const gradedSubjects = gradesList.filter(g => g.final_grade !== null).length;
      
      if (gradedSubjects === 0) {
        return null;
      }

      // Calculate average
      const sum = gradesList.reduce((acc, g) => acc + parseFloat(g.final_grade || 0), 0);
      const average = sum / gradedSubjects;

      // Determine achievement
      let achievement = '----';
      if (average >= 98) {
        achievement = 'With Highest Honors';
      } else if (average >= 95) {
        achievement = 'With High Honors';
      } else if (average >= 90) {
        achievement = 'With Honors';
      }

      const gradingPeriod = gradesList[0].grading_period;
      const yearlevel = gradesList[0].yearlevel;

      // Check if achievement record exists
      const existingAchievement = await connection.execute(
        `SELECT achievement_id FROM student_achievements 
         WHERE user_id = ? AND school_year = ? AND period_id = ?`,
        [studentId, schoolYear, periodId]
      );

      if (existingAchievement[0].length > 0) {
        // Update existing
        await connection.execute(
          `UPDATE student_achievements 
           SET average = ?, achievement = ?, total_subjects = ?, graded_subjects = ?
           WHERE achievement_id = ?`,
          [average.toFixed(2), achievement, totalSubjects, gradedSubjects, 
           existingAchievement[0][0].achievement_id]
        );
      } else {
        // Insert new
        await connection.execute(
          `INSERT INTO student_achievements 
           (user_id, school_year, yearlevel, period_id, grading_period, 
            average, achievement, total_subjects, graded_subjects)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [studentId, schoolYear, yearlevel, periodId, gradingPeriod, 
           average.toFixed(2), achievement, totalSubjects, gradedSubjects]
        );
      }

      return { average: average.toFixed(2), achievement, totalSubjects, gradedSubjects };
    });
  }

  /**
   * Recalculate achievements for all students in a section for a period
   */
  static async recalculateAchievementsForSection(sectionId, schoolYear, periodId) {
    // Get all students in section
    const students = await query(
      'SELECT user_id FROM student_info WHERE section_id = ? AND status_enroll = "Enrolled"',
      [sectionId]
    );

    const results = [];
    for (const student of students) {
      const result = await this.calculateAchievements(student.user_id, schoolYear, periodId);
      if (result) {
        results.push({ user_id: student.user_id, ...result });
      }
    }

    return results;
  }
}

module.exports = Grade;