const { query, transaction } = require('../config/database');

class Section {
  // ==================== BASIC CRUD OPERATIONS ====================

  /**
   * Get all sections with filters
   */
  static async getAll(filters = {}) {
    let sql = `
      SELECT s.section_id, s.section_name, s.yearlevel, s.school_year,
             s.adviser_id, s.max_capacity, s.current_count, s.created_at,
             CONCAT(t.fname, ' ', t.lname) as adviser_name,
             t.email as adviser_email
      FROM section_info s
      LEFT JOIN teacher_info t ON s.adviser_id = t.user_id
      WHERE 1=1
    `;
    const params = [];

    if (filters.school_year) {
      sql += ' AND s.school_year = ?';
      params.push(filters.school_year);
    }

    if (filters.yearlevel) {
      sql += ' AND s.yearlevel = ?';
      params.push(filters.yearlevel);
    }

    if (filters.adviser_id) {
      sql += ' AND s.adviser_id = ?';
      params.push(filters.adviser_id);
    }

    if (filters.search) {
      sql += ' AND s.section_name LIKE ?';
      params.push(`%${filters.search}%`);
    }

    sql += ' ORDER BY s.yearlevel, s.section_name';

    if (filters.limit && filters.offset !== undefined) {
      sql += ' LIMIT ? OFFSET ?';
      params.push(parseInt(filters.limit), parseInt(filters.offset));
    }

    return await query(sql, params);
  }

  /**
   * Count sections with filters
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM section_info WHERE 1=1';
    const params = [];

    if (filters.school_year) {
      sql += ' AND school_year = ?';
      params.push(filters.school_year);
    }

    if (filters.yearlevel) {
      sql += ' AND yearlevel = ?';
      params.push(filters.yearlevel);
    }

    if (filters.adviser_id) {
      sql += ' AND adviser_id = ?';
      params.push(filters.adviser_id);
    }

    if (filters.search) {
      sql += ' AND section_name LIKE ?';
      params.push(`%${filters.search}%`);
    }

    const results = await query(sql, params);
    return results[0].total;
  }

  /**
   * Get section by ID
   */
  static async findById(sectionId) {
    const sql = `
      SELECT s.section_id, s.section_name, s.yearlevel, s.school_year,
             s.adviser_id, s.max_capacity, s.current_count, s.created_at,
             CONCAT(t.fname, ' ', t.lname) as adviser_name,
             t.email as adviser_email,
             t.position as adviser_position
      FROM section_info s
      LEFT JOIN teacher_info t ON s.adviser_id = t.user_id
      WHERE s.section_id = ?
    `;
    const results = await query(sql, [sectionId]);
    return results[0] || null;
  }

  /**
   * Create new section
   */
  static async create(sectionData) {
    const { section_name, yearlevel, school_year, adviser_id, max_capacity } = sectionData;

    // Check for duplicate section name in same year level and school year
    const existing = await query(
      `SELECT section_id FROM section_info 
       WHERE section_name = ? AND yearlevel = ? AND school_year = ?`,
      [section_name, yearlevel, school_year]
    );

    if (existing.length > 0) {
      throw new Error('Section name already exists for this year level and school year');
    }

    const sql = `
      INSERT INTO section_info (section_name, yearlevel, school_year, adviser_id, max_capacity, current_count)
      VALUES (?, ?, ?, ?, ?, 0)
    `;
    
    const result = await query(sql, [
      section_name,
      yearlevel,
      school_year,
      adviser_id || null,
      max_capacity || 50
    ]);

    return { section_id: result.insertId };
  }

  /**
   * Update section
   */
  static async update(sectionId, updateData) {
    const { section_name, yearlevel, adviser_id, max_capacity } = updateData;

    const updates = [];
    const params = [];

    if (section_name) {
      updates.push('section_name = ?');
      params.push(section_name);
    }
    if (yearlevel) {
      updates.push('yearlevel = ?');
      params.push(yearlevel);
    }
    if (adviser_id !== undefined) {
      updates.push('adviser_id = ?');
      params.push(adviser_id || null);
    }
    if (max_capacity) {
      updates.push('max_capacity = ?');
      params.push(max_capacity);
    }

    if (updates.length === 0) {
      return null;
    }

    params.push(sectionId);
    const sql = `UPDATE section_info SET ${updates.join(', ')} WHERE section_id = ?`;

    return await query(sql, params);
  }

  /**
   * Delete section
   */
  static async delete(sectionId) {
    // Check if there are students in this section
    const [students] = await query(
      'SELECT COUNT(*) as count FROM student_info WHERE section_id = ?',
      [sectionId]
    );

    if (students[0].count > 0) {
      throw new Error('Cannot delete section with enrolled students');
    }

    // Check if there are subject assignments
    const [assignments] = await query(
      'SELECT COUNT(*) as count FROM subject_section_assignments WHERE section_id = ?',
      [sectionId]
    );

    if (assignments[0].count > 0) {
      throw new Error('Cannot delete section with subject assignments');
    }

    const sql = 'DELETE FROM section_info WHERE section_id = ?';
    return await query(sql, [sectionId]);
  }

  // ==================== STUDENT MANAGEMENT ====================

  /**
   * Get students in a section
   */
  static async getStudents(sectionId) {
    const sql = `
      SELECT s.user_id, s.fname, s.lname, s.mname, s.email, s.gender,
             s.date_of_birth, s.yearlevel, s.strand, s.position, s.status_enroll
      FROM student_info s
      WHERE s.section_id = ?
      ORDER BY s.lname, s.fname
    `;
    return await query(sql, [sectionId]);
  }

  /**
   * Get enrolled students count in a section
   */
  static async getEnrolledCount(sectionId) {
    const sql = `
      SELECT COUNT(*) as count
      FROM student_info
      WHERE section_id = ? AND status_enroll = 'Enrolled'
    `;
    const results = await query(sql, [sectionId]);
    return results[0].count;
  }

  /**
   * Add student to section
   */
  static async addStudent(sectionId, studentId) {
    return await transaction(async (connection) => {
      // Get section info
      const [sections] = await connection.execute(
        'SELECT section_name, max_capacity, current_count FROM section_info WHERE section_id = ?',
        [sectionId]
      );

      if (sections.length === 0) {
        throw new Error('Section not found');
      }

      const section = sections[0];

      // Check capacity
      if (section.current_count >= section.max_capacity) {
        throw new Error('Section is at full capacity');
      }

      // Update student
      await connection.execute(
        'UPDATE student_info SET section_id = ?, section_name = ? WHERE user_id = ?',
        [sectionId, section.section_name, studentId]
      );

      // Update section count
      await connection.execute(
        'UPDATE section_info SET current_count = current_count + 1 WHERE section_id = ?',
        [sectionId]
      );

      return { section_id: sectionId, student_id: studentId };
    });
  }

  /**
   * Remove student from section
   */
  static async removeStudent(sectionId, studentId) {
    return await transaction(async (connection) => {
      // Update student
      await connection.execute(
        'UPDATE student_info SET section_id = NULL, section_name = NULL WHERE user_id = ? AND section_id = ?',
        [studentId, sectionId]
      );

      // Update section count
      await connection.execute(
        'UPDATE section_info SET current_count = GREATEST(0, current_count - 1) WHERE section_id = ?',
        [sectionId]
      );

      return { section_id: sectionId, student_id: studentId };
    });
  }

  /**
   * Update section student count (recalculate from actual students)
   */
  static async updateStudentCount(sectionId) {
    const sql = `
      UPDATE section_info 
      SET current_count = (
        SELECT COUNT(*) FROM student_info 
        WHERE section_id = ? AND status_enroll = 'Enrolled'
      )
      WHERE section_id = ?
    `;
    return await query(sql, [sectionId, sectionId]);
  }

  // ==================== SUBJECT ASSIGNMENTS ====================

  /**
   * Get subjects assigned to section
   */
  static async getSubjects(sectionId) {
    const sql = `
      SELECT ssa.id, ssa.sub_code, s.sub_name, ssa.teacher_id,
             CONCAT(t.fname, ' ', t.lname) as teacher_name,
             t.email as teacher_email,
             ssa.yearlevel, ssa.school_year
      FROM subject_section_assignments ssa
      JOIN subject_info s ON ssa.sub_code = s.sub_code AND ssa.school_year = s.school_year
      LEFT JOIN teacher_info t ON ssa.teacher_id = t.user_id
      WHERE ssa.section_id = ?
      ORDER BY s.sub_name
    `;
    return await query(sql, [sectionId]);
  }

  /**
   * Assign subject to section
   */
  static async assignSubject(sectionId, subCode, teacherId, yearlevel, schoolYear) {
    // Check if already assigned
    const existing = await query(
      `SELECT id FROM subject_section_assignments 
       WHERE sub_code = ? AND section_id = ? AND school_year = ?`,
      [subCode, sectionId, schoolYear]
    );

    if (existing.length > 0) {
      throw new Error('Subject already assigned to this section');
    }

    const sql = `
      INSERT INTO subject_section_assignments (sub_code, teacher_id, section_id, yearlevel, school_year)
      VALUES (?, ?, ?, ?, ?)
    `;
    
    const result = await query(sql, [subCode, teacherId, sectionId, yearlevel, schoolYear]);
    return { assignment_id: result.insertId };
  }

  /**
   * Remove subject from section
   */
  static async removeSubject(assignmentId) {
    const sql = 'DELETE FROM subject_section_assignments WHERE id = ?';
    return await query(sql, [assignmentId]);
  }

  // ==================== SECTION STATISTICS ====================

  /**
   * Get section statistics
   */
  static async getStatistics(sectionId) {
    const stats = {};

    // Basic info
    const section = await this.findById(sectionId);
    if (!section) {
      return null;
    }

    stats.section = section;

    // Student count by status
    const [studentStatus] = await query(
      `SELECT status_enroll, COUNT(*) as count
       FROM student_info
       WHERE section_id = ?
       GROUP BY status_enroll`,
      [sectionId]
    );
    stats.studentsByStatus = studentStatus;

    // Gender distribution
    const [genderDist] = await query(
      `SELECT gender, COUNT(*) as count
       FROM student_info
       WHERE section_id = ? AND status_enroll = 'Enrolled'
       GROUP BY gender`,
      [sectionId]
    );
    stats.genderDistribution = genderDist;

    // Subject count
    const [subjectCount] = await query(
      `SELECT COUNT(*) as count
       FROM subject_section_assignments
       WHERE section_id = ?`,
      [sectionId]
    );
    stats.totalSubjects = subjectCount[0].count;

    // Average grades (if any grades exist)
    const [avgGrades] = await query(
      `SELECT 
         COUNT(DISTINCT user_id) as students_with_grades,
         ROUND(AVG(final_grade), 2) as average_grade,
         MAX(final_grade) as highest_grade,
         MIN(final_grade) as lowest_grade
       FROM grade_records
       WHERE section_id = ?`,
      [sectionId]
    );
    stats.gradeStatistics = avgGrades[0];

    // Top performers in section
    const [topPerformers] = await query(
      `SELECT s.user_id, CONCAT(s.fname, ' ', s.lname) as student_name,
              ROUND(AVG(g.final_grade), 2) as average
       FROM student_info s
       JOIN grade_records g ON s.user_id = g.user_id
       WHERE s.section_id = ? AND s.status_enroll = 'Enrolled'
       GROUP BY s.user_id
       HAVING average IS NOT NULL
       ORDER BY average DESC
       LIMIT 5`,
      [sectionId]
    );
    stats.topPerformers = topPerformers;

    return stats;
  }

  /**
   * Get section details with all related information
   */
  static async getWithDetails(sectionId) {
    const section = await this.findById(sectionId);
    
    if (!section) {
      return null;
    }

    const [students, subjects, statistics] = await Promise.all([
      this.getStudents(sectionId),
      this.getSubjects(sectionId),
      this.getStatistics(sectionId)
    ]);

    return {
      ...section,
      students,
      subjects,
      statistics
    };
  }

  // ==================== ADVISER OPERATIONS ====================

  /**
   * Assign adviser to section
   */
  static async assignAdviser(sectionId, adviserId) {
    // Check if adviser is already assigned to another section in the same school year
    const section = await this.findById(sectionId);
    if (!section) {
      throw new Error('Section not found');
    }

    const existing = await query(
      `SELECT section_id, section_name FROM section_info 
       WHERE adviser_id = ? AND school_year = ? AND section_id != ?`,
      [adviserId, section.school_year, sectionId]
    );

    if (existing.length > 0) {
      throw new Error(`Adviser is already assigned to section ${existing[0].section_name}`);
    }

    const sql = 'UPDATE section_info SET adviser_id = ? WHERE section_id = ?';
    return await query(sql, [adviserId, sectionId]);
  }

  /**
   * Remove adviser from section
   */
  static async removeAdviser(sectionId) {
    const sql = 'UPDATE section_info SET adviser_id = NULL WHERE section_id = ?';
    return await query(sql, [sectionId]);
  }

  /**
   * Get sections without advisers
   */
  static async getSectionsWithoutAdviser(schoolYear) {
    const sql = `
      SELECT section_id, section_name, yearlevel, school_year, max_capacity, current_count
      FROM section_info
      WHERE adviser_id IS NULL AND school_year = ?
      ORDER BY yearlevel, section_name
    `;
    return await query(sql, [schoolYear]);
  }

  // ==================== VALIDATION ====================

  /**
   * Check if section name is unique for year level and school year
   */
  static async isNameUnique(sectionName, yearlevel, schoolYear, excludeSectionId = null) {
    let sql = `
      SELECT section_id FROM section_info 
      WHERE section_name = ? AND yearlevel = ? AND school_year = ?
    `;
    const params = [sectionName, yearlevel, schoolYear];

    if (excludeSectionId) {
      sql += ' AND section_id != ?';
      params.push(excludeSectionId);
    }

    const results = await query(sql, params);
    return results.length === 0;
  }

  /**
   * Check if section has capacity for more students
   */
  static async hasCapacity(sectionId) {
    const section = await this.findById(sectionId);
    if (!section) {
      return false;
    }
    return section.current_count < section.max_capacity;
  }
}

module.exports = Section;