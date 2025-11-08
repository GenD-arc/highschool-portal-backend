const { query, transaction } = require('../config/database');

class Teacher {
  // ==================== TEACHER PROFILE ====================

  /**
   * Get teacher details by ID
   */
  static async findById(teacherId) {
    const sql = `
      SELECT t.*, u.email, u.role, u.status, u.last_login
      FROM teacher_info t
      JOIN tblusers u ON t.user_id = u.user_id
      WHERE t.user_id = ?
    `;
    const results = await query(sql, [teacherId]);
    return results[0] || null;
  }

  /**
   * Get all teachers with filters
   */
  static async getAll(filters = {}) {
    let sql = `
      SELECT t.user_id, t.fname, t.lname, t.mname, t.email, t.position,
             t.qualification, t.hire_date, t.employment_status,
             u.status, u.last_login
      FROM teacher_info t
      JOIN tblusers u ON t.user_id = u.user_id
      WHERE 1=1
    `;
    const params = [];

    if (filters.position) {
      sql += ' AND t.position = ?';
      params.push(filters.position);
    }

    if (filters.employment_status) {
      sql += ' AND t.employment_status = ?';
      params.push(filters.employment_status);
    }

    if (filters.search) {
      sql += ' AND (t.fname LIKE ? OR t.lname LIKE ? OR t.user_id LIKE ? OR t.email LIKE ?)';
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    sql += ' ORDER BY t.lname, t.fname';

    if (filters.limit && filters.offset !== undefined) {
      sql += ' LIMIT ? OFFSET ?';
      params.push(parseInt(filters.limit), parseInt(filters.offset));
    }

    return await query(sql, params);
  }

  /**
   * Count teachers with filters
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM teacher_info t WHERE 1=1';
    const params = [];

    if (filters.position) {
      sql += ' AND t.position = ?';
      params.push(filters.position);
    }

    if (filters.employment_status) {
      sql += ' AND t.employment_status = ?';
      params.push(filters.employment_status);
    }

    if (filters.search) {
      sql += ' AND (t.fname LIKE ? OR t.lname LIKE ? OR t.user_id LIKE ? OR t.email LIKE ?)';
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    const results = await query(sql, params);
    return results[0].total;
  }

  // ==================== SUBJECT ASSIGNMENTS ====================

  /**
   * Get teacher's assigned subjects
   */
  static async getAssignedSubjects(teacherId, schoolYear = null) {
    let sql = `
      SELECT DISTINCT s.sub_code, s.sub_name, s.yearlevel, s.school_year,
             COUNT(DISTINCT ssa.section_id) as section_count
      FROM subject_info s
      JOIN subject_section_assignments ssa ON s.sub_code = ssa.sub_code 
        AND s.school_year = ssa.school_year
      WHERE ssa.teacher_id = ?
    `;
    const params = [teacherId];

    if (schoolYear) {
      sql += ' AND s.school_year = ?';
      params.push(schoolYear);
    }

    sql += ' GROUP BY s.sub_code, s.school_year ORDER BY s.sub_name';

    return await query(sql, params);
  }

  /**
   * Get teacher's assigned sections
   */
  static async getAssignedSections(teacherId, schoolYear = null) {
    let sql = `
      SELECT DISTINCT sec.section_id, sec.section_name, sec.yearlevel, 
             sec.school_year, sec.max_capacity, sec.current_count,
             COUNT(DISTINCT ssa.sub_code) as subject_count
      FROM section_info sec
      JOIN subject_section_assignments ssa ON sec.section_id = ssa.section_id
      WHERE ssa.teacher_id = ?
    `;
    const params = [teacherId];

    if (schoolYear) {
      sql += ' AND sec.school_year = ?';
      params.push(schoolYear);
    }

    sql += ' GROUP BY sec.section_id ORDER BY sec.yearlevel, sec.section_name';

    return await query(sql, params);
  }

  /**
   * Get detailed subject-section assignments for a teacher
   */
  static async getDetailedAssignments(teacherId, schoolYear = null) {
    let sql = `
      SELECT ssa.id, ssa.sub_code, s.sub_name, ssa.section_id, 
             sec.section_name, ssa.yearlevel, ssa.school_year,
             sec.current_count as student_count,
             sec.adviser_id,
             CONCAT(adv.fname, ' ', adv.lname) as adviser_name
      FROM subject_section_assignments ssa
      JOIN subject_info s ON ssa.sub_code = s.sub_code AND ssa.school_year = s.school_year
      JOIN section_info sec ON ssa.section_id = sec.section_id
      LEFT JOIN teacher_info adv ON sec.adviser_id = adv.user_id
      WHERE ssa.teacher_id = ?
    `;
    const params = [teacherId];

    if (schoolYear) {
      sql += ' AND ssa.school_year = ?';
      params.push(schoolYear);
    }

    sql += ' ORDER BY s.sub_name, sec.section_name';

    return await query(sql, params);
  }

  /**
   * Check if teacher is assigned to a specific subject-section
   */
  static async isAssignedTo(teacherId, subCode, sectionId, schoolYear) {
    const sql = `
      SELECT id FROM subject_section_assignments
      WHERE teacher_id = ? AND sub_code = ? AND section_id = ? AND school_year = ?
    `;
    const results = await query(sql, [teacherId, subCode, sectionId, schoolYear]);
    return results.length > 0;
  }

  // ==================== ADVISER-SPECIFIC OPERATIONS ====================

  /**
   * Get adviser's assigned section (if teacher is an adviser)
   */
  static async getAdviserSection(adviserId, schoolYear = null) {
    let sql = `
      SELECT sec.*, 
             COUNT(DISTINCT st.user_id) as enrolled_count,
             (SELECT COUNT(*) FROM student_info 
              WHERE section_id = sec.section_id 
              AND status_enroll = 'Enrolled') as active_students
      FROM section_info sec
      LEFT JOIN student_info st ON sec.section_id = st.section_id
      WHERE sec.adviser_id = ?
    `;
    const params = [adviserId];

    if (schoolYear) {
      sql += ' AND sec.school_year = ?';
      params.push(schoolYear);
    }

    sql += ' GROUP BY sec.section_id';

    const results = await query(sql, params);
    return results[0] || null;
  }

  /**
   * Get students in adviser's section
   */
  static async getAdviserStudents(adviserId, schoolYear = null) {
    let sql = `
      SELECT st.user_id, st.fname, st.lname, st.mname, st.email, st.gender,
             st.date_of_birth, st.yearlevel, st.section_name, st.section_id,
             st.strand, st.position, st.status_enroll
      FROM student_info st
      JOIN section_info sec ON st.section_id = sec.section_id
      WHERE sec.adviser_id = ? AND st.status_enroll = 'Enrolled'
    `;
    const params = [adviserId];

    if (schoolYear) {
      sql += ' AND sec.school_year = ?';
      params.push(schoolYear);
    }

    sql += ' ORDER BY st.lname, st.fname';

    return await query(sql, params);
  }

  // ==================== DASHBOARD & STATISTICS ====================

  /**
   * Get teacher dashboard data
   */
  static async getDashboardData(teacherId, schoolYear) {
    const [subjects, sections, assignments] = await Promise.all([
      this.getAssignedSubjects(teacherId, schoolYear),
      this.getAssignedSections(teacherId, schoolYear),
      this.getDetailedAssignments(teacherId, schoolYear)
    ]);

    // Get grade submission statistics
    const submissionStats = await query(
      `SELECT 
         COUNT(DISTINCT gs.submission_id) as total_submissions,
         COUNT(DISTINCT CASE WHEN gs.can_edit = 0 THEN gs.submission_id END) as locked_submissions,
         COUNT(DISTINCT gp.period_id) as active_periods
       FROM grade_submissions gs
       JOIN grading_periods gp ON gs.period_id = gp.period_id
       WHERE gs.teacher_id = ? AND gs.school_year = ?`,
      [teacherId, schoolYear]
    );

    // Get pending grading periods
    const pendingPeriods = await query(
      `SELECT DISTINCT gp.period_id, gp.grading_period, gp.yearlevel, 
              gp.grade_input_start, gp.grade_input_end
       FROM grading_periods gp
       WHERE gp.is_open = 1 
         AND gp.school_year = ?
         AND gp.yearlevel IN (
           SELECT DISTINCT yearlevel FROM subject_section_assignments
           WHERE teacher_id = ? AND school_year = ?
         )
       ORDER BY gp.grade_input_end`,
      [schoolYear, teacherId, schoolYear]
    );

    return {
      teacher: await this.findById(teacherId),
      subjects,
      sections,
      assignments,
      statistics: {
        total_subjects: subjects.length,
        total_sections: sections.length,
        total_assignments: assignments.length,
        total_students: sections.reduce((sum, sec) => sum + sec.student_count, 0),
        submission_stats: submissionStats[0],
        pending_periods: pendingPeriods
      }
    };
  }

  /**
   * Get students in a specific class (subject-section)
   */
  static async getClassStudents(teacherId, subCode, sectionId, schoolYear) {
    // First verify teacher is assigned
    const isAssigned = await this.isAssignedTo(teacherId, subCode, sectionId, schoolYear);
    if (!isAssigned) {
      return null;
    }

    const sql = `
      SELECT st.user_id, st.fname, st.lname, st.mname, st.email, st.gender,
             st.yearlevel, st.section_name, st.status_enroll,
             (SELECT AVG(g.final_grade) 
              FROM grade_records g 
              WHERE g.user_id = st.user_id 
                AND g.sub_code = ? 
                AND g.school_year = ?) as subject_average
      FROM student_info st
      WHERE st.section_id = ? AND st.status_enroll = 'Enrolled'
      ORDER BY st.lname, st.fname
    `;

    return await query(sql, [subCode, schoolYear, sectionId]);
  }

  // ==================== WORKLOAD & ANALYTICS ====================

  /**
   * Get teacher workload summary
   */
  static async getWorkloadSummary(teacherId, schoolYear) {
    const sql = `
      SELECT 
        ssa.yearlevel,
        COUNT(DISTINCT ssa.section_id) as sections,
        COUNT(DISTINCT ssa.sub_code) as subjects,
        SUM(sec.current_count) as total_students
      FROM subject_section_assignments ssa
      JOIN section_info sec ON ssa.section_id = sec.section_id
      WHERE ssa.teacher_id = ? AND ssa.school_year = ?
      GROUP BY ssa.yearlevel
      ORDER BY ssa.yearlevel
    `;

    return await query(sql, [teacherId, schoolYear]);
  }

  /**
   * Get teacher's grade submission completion rate
   */
  static async getSubmissionCompletionRate(teacherId, schoolYear) {
    const sql = `
      SELECT 
        gp.grading_period,
        gp.yearlevel,
        COUNT(DISTINCT ssa.id) as expected_submissions,
        COUNT(DISTINCT gs.submission_id) as completed_submissions,
        ROUND(COUNT(DISTINCT gs.submission_id) * 100.0 / COUNT(DISTINCT ssa.id), 2) as completion_rate
      FROM grading_periods gp
      CROSS JOIN subject_section_assignments ssa
      LEFT JOIN grade_submissions gs ON 
        ssa.sub_code = gs.sub_code AND
        ssa.section_id = gs.section_id AND
        gs.period_id = gp.period_id AND
        gs.teacher_id = ssa.teacher_id
      WHERE ssa.teacher_id = ? 
        AND ssa.school_year = ?
        AND gp.school_year = ?
        AND ssa.yearlevel = gp.yearlevel
      GROUP BY gp.period_id, gp.yearlevel
      ORDER BY gp.period_id
    `;

    return await query(sql, [teacherId, schoolYear, schoolYear]);
  }

  // ==================== ADMIN OPERATIONS ====================

  /**
   * Create new teacher (Admin only)
   */
  static async create(teacherData) {
    return await transaction(async (connection) => {
      const { user_id, fname, lname, mname, email, position, qualification, hire_date, employment_status } = teacherData;

      // Insert into teacher_info
      await connection.execute(
        `INSERT INTO teacher_info 
         (user_id, fname, lname, mname, email, position, qualification, hire_date, employment_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [user_id, fname, lname, mname, email, position, qualification, hire_date, employment_status]
      );

      return { user_id };
    });
  }

  /**
   * Update teacher information (Admin only)
   */
  static async update(teacherId, updateData) {
    const { fname, lname, mname, email, position, qualification, hire_date, employment_status } = updateData;

    const updates = [];
    const params = [];

    if (fname) {
      updates.push('fname = ?');
      params.push(fname);
    }
    if (lname) {
      updates.push('lname = ?');
      params.push(lname);
    }
    if (mname !== undefined) {
      updates.push('mname = ?');
      params.push(mname);
    }
    if (email) {
      updates.push('email = ?');
      params.push(email);
    }
    if (position) {
      updates.push('position = ?');
      params.push(position);
    }
    if (qualification !== undefined) {
      updates.push('qualification = ?');
      params.push(qualification);
    }
    if (hire_date) {
      updates.push('hire_date = ?');
      params.push(hire_date);
    }
    if (employment_status) {
      updates.push('employment_status = ?');
      params.push(employment_status);
    }

    if (updates.length === 0) {
      return null;
    }

    params.push(teacherId);
    const sql = `UPDATE teacher_info SET ${updates.join(', ')} WHERE user_id = ?`;

    return await query(sql, params);
  }

  /**
   * Delete teacher (Admin only)
   */
  static async delete(teacherId) {
    // This will cascade delete from tblusers due to foreign key
    return await query('DELETE FROM teacher_info WHERE user_id = ?', [teacherId]);
  }

  /**
   * Assign teacher to subject-section (Admin only)
   */
  static async assignToSubjectSection(teacherId, subCode, sectionId, yearlevel, schoolYear) {
    const sql = `
      INSERT INTO subject_section_assignments 
      (sub_code, teacher_id, section_id, yearlevel, school_year)
      VALUES (?, ?, ?, ?, ?)
    `;
    return await query(sql, [subCode, teacherId, sectionId, yearlevel, schoolYear]);
  }

  /**
   * Remove teacher from subject-section (Admin only)
   */
  static async removeFromSubjectSection(assignmentId) {
    return await query('DELETE FROM subject_section_assignments WHERE id = ?', [assignmentId]);
  }
}

module.exports = Teacher;