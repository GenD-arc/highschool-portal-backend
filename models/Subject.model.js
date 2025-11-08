const { query, transaction } = require('../config/database');

class Subject {
  // ==================== BASIC CRUD OPERATIONS ====================

  /**
   * Get all subjects with filters
   */
  static async getAll(filters = {}) {
    let sql = `
      SELECT s.sub_code, s.sub_name, s.teacher_id, s.yearlevel, s.school_year, s.created_at,
             CONCAT(t.fname, ' ', t.lname) as teacher_name,
             t.email as teacher_email,
             (SELECT COUNT(*) FROM subject_section_assignments ssa 
              WHERE ssa.sub_code = s.sub_code AND ssa.school_year = s.school_year) as section_count
      FROM subject_info s
      LEFT JOIN teacher_info t ON s.teacher_id = t.user_id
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

    if (filters.teacher_id) {
      sql += ' AND s.teacher_id = ?';
      params.push(filters.teacher_id);
    }

    if (filters.search) {
      sql += ' AND (s.sub_code LIKE ? OR s.sub_name LIKE ?)';
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm);
    }

    sql += ' ORDER BY s.yearlevel, s.sub_name';

    if (filters.limit && filters.offset !== undefined) {
      sql += ' LIMIT ? OFFSET ?';
      params.push(parseInt(filters.limit), parseInt(filters.offset));
    }

    return await query(sql, params);
  }

  /**
   * Count subjects with filters
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM subject_info WHERE 1=1';
    const params = [];

    if (filters.school_year) {
      sql += ' AND school_year = ?';
      params.push(filters.school_year);
    }

    if (filters.yearlevel) {
      sql += ' AND yearlevel = ?';
      params.push(filters.yearlevel);
    }

    if (filters.teacher_id) {
      sql += ' AND teacher_id = ?';
      params.push(filters.teacher_id);
    }

    if (filters.search) {
      sql += ' AND (sub_code LIKE ? OR sub_name LIKE ?)';
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm);
    }

    const results = await query(sql, params);
    return results[0].total;
  }

  /**
   * Get subject by code and school year
   */
  static async findByCode(subCode, schoolYear) {
    const sql = `
      SELECT s.sub_code, s.sub_name, s.teacher_id, s.yearlevel, s.school_year, s.created_at,
             CONCAT(t.fname, ' ', t.lname) as teacher_name,
             t.email as teacher_email,
             t.position as teacher_position
      FROM subject_info s
      LEFT JOIN teacher_info t ON s.teacher_id = t.user_id
      WHERE s.sub_code = ? AND s.school_year = ?
    `;
    const results = await query(sql, [subCode, schoolYear]);
    return results[0] || null;
  }

  /**
   * Create new subject
   */
  static async create(subjectData) {
    const { sub_code, sub_name, teacher_id, yearlevel, school_year } = subjectData;

    // Check for duplicate
    const existing = await this.findByCode(sub_code, school_year);
    if (existing) {
      throw new Error('Subject code already exists for this school year');
    }

    const sql = `
      INSERT INTO subject_info (sub_code, sub_name, teacher_id, yearlevel, school_year)
      VALUES (?, ?, ?, ?, ?)
    `;
    
    await query(sql, [sub_code, sub_name, teacher_id || null, yearlevel, school_year]);
    
    return { sub_code, school_year };
  }

  /**
   * Update subject
   */
  static async update(subCode, schoolYear, updateData) {
    const { sub_name, teacher_id, yearlevel } = updateData;

    const updates = [];
    const params = [];

    if (sub_name) {
      updates.push('sub_name = ?');
      params.push(sub_name);
    }
    if (teacher_id !== undefined) {
      updates.push('teacher_id = ?');
      params.push(teacher_id || null);
    }
    if (yearlevel) {
      updates.push('yearlevel = ?');
      params.push(yearlevel);
    }

    if (updates.length === 0) {
      return null;
    }

    params.push(subCode, schoolYear);
    const sql = `UPDATE subject_info SET ${updates.join(', ')} WHERE sub_code = ? AND school_year = ?`;

    return await query(sql, params);
  }

  /**
   * Delete subject
   */
  static async delete(subCode, schoolYear) {
    // Check if there are section assignments
    const [assignments] = await query(
      'SELECT COUNT(*) as count FROM subject_section_assignments WHERE sub_code = ? AND school_year = ?',
      [subCode, schoolYear]
    );

    if (assignments[0].count > 0) {
      throw new Error('Cannot delete subject with existing section assignments');
    }

    // Check if there are grade records
    const [grades] = await query(
      'SELECT COUNT(*) as count FROM grade_records WHERE sub_code = ? AND school_year = ?',
      [subCode, schoolYear]
    );

    if (grades[0].count > 0) {
      throw new Error('Cannot delete subject with existing grade records');
    }

    const sql = 'DELETE FROM subject_info WHERE sub_code = ? AND school_year = ?';
    return await query(sql, [subCode, schoolYear]);
  }

  // ==================== SECTION ASSIGNMENTS ====================

  /**
   * Get sections where subject is taught
   */
  static async getSections(subCode, schoolYear) {
    const sql = `
      SELECT ssa.id as assignment_id, ssa.section_id, sec.section_name, 
             ssa.yearlevel, ssa.teacher_id,
             CONCAT(t.fname, ' ', t.lname) as teacher_name,
             sec.current_count as student_count,
             sec.adviser_id,
             CONCAT(adv.fname, ' ', adv.lname) as adviser_name
      FROM subject_section_assignments ssa
      JOIN section_info sec ON ssa.section_id = sec.section_id
      LEFT JOIN teacher_info t ON ssa.teacher_id = t.user_id
      LEFT JOIN teacher_info adv ON sec.adviser_id = adv.user_id
      WHERE ssa.sub_code = ? AND ssa.school_year = ?
      ORDER BY sec.section_name
    `;
    return await query(sql, [subCode, schoolYear]);
  }

  /**
   * Get all students enrolled in subject (across all sections)
   */
  static async getStudents(subCode, schoolYear) {
    const sql = `
      SELECT DISTINCT s.user_id, s.fname, s.lname, s.mname, 
             s.yearlevel, s.section_name, s.section_id,
             sec.section_name as section_name_full
      FROM student_info s
      JOIN section_info sec ON s.section_id = sec.section_id
      JOIN subject_section_assignments ssa ON sec.section_id = ssa.section_id
      WHERE ssa.sub_code = ? AND ssa.school_year = ? AND s.status_enroll = 'Enrolled'
      ORDER BY sec.section_name, s.lname, s.fname
    `;
    return await query(sql, [subCode, schoolYear]);
  }

  /**
   * Assign subject to section
   */
  static async assignToSection(subCode, sectionId, teacherId, yearlevel, schoolYear) {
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
  static async removeFromSection(assignmentId) {
    const sql = 'DELETE FROM subject_section_assignments WHERE id = ?';
    return await query(sql, [assignmentId]);
  }

  /**
   * Update teacher for subject-section assignment
   */
  static async updateAssignmentTeacher(assignmentId, teacherId) {
    const sql = 'UPDATE subject_section_assignments SET teacher_id = ? WHERE id = ?';
    return await query(sql, [teacherId, assignmentId]);
  }

  // ==================== STATISTICS & ANALYTICS ====================

  /**
   * Get subject statistics
   */
  static async getStatistics(subCode, schoolYear) {
    const stats = {};

    // Basic info
    const subject = await this.findByCode(subCode, schoolYear);
    if (!subject) {
      return null;
    }
    stats.subject = subject;

    // Number of sections
    const [sectionCount] = await query(
      `SELECT COUNT(DISTINCT section_id) as count
       FROM subject_section_assignments
       WHERE sub_code = ? AND school_year = ?`,
      [subCode, schoolYear]
    );
    stats.totalSections = sectionCount[0].count;

    // Number of students
    const [studentCount] = await query(
      `SELECT COUNT(DISTINCT s.user_id) as count
       FROM student_info s
       JOIN section_info sec ON s.section_id = sec.section_id
       JOIN subject_section_assignments ssa ON sec.section_id = ssa.section_id
       WHERE ssa.sub_code = ? AND ssa.school_year = ? AND s.status_enroll = 'Enrolled'`,
      [subCode, schoolYear]
    );
    stats.totalStudents = studentCount[0].count;

    // Number of teachers teaching this subject
    const [teacherCount] = await query(
      `SELECT COUNT(DISTINCT teacher_id) as count
       FROM subject_section_assignments
       WHERE sub_code = ? AND school_year = ?`,
      [subCode, schoolYear]
    );
    stats.totalTeachers = teacherCount[0].count;

    // Grade statistics
    const [gradeStats] = await query(
      `SELECT 
         COUNT(*) as total_grades,
         ROUND(AVG(final_grade), 2) as average_grade,
         MAX(final_grade) as highest_grade,
         MIN(final_grade) as lowest_grade,
         SUM(CASE WHEN remarks = 'Passed' THEN 1 ELSE 0 END) as passed,
         SUM(CASE WHEN remarks = 'Failed' THEN 1 ELSE 0 END) as failed
       FROM grade_records
       WHERE sub_code = ? AND school_year = ?`,
      [subCode, schoolYear]
    );
    stats.gradeStatistics = gradeStats[0];

    // Grade distribution by section
    const [gradesBySection] = await query(
      `SELECT sec.section_name, 
              COUNT(*) as student_count,
              ROUND(AVG(g.final_grade), 2) as average_grade
       FROM grade_records g
       JOIN section_info sec ON g.section_id = sec.section_id
       WHERE g.sub_code = ? AND g.school_year = ?
       GROUP BY sec.section_id
       ORDER BY sec.section_name`,
      [subCode, schoolYear]
    );
    stats.gradesBySection = gradesBySection;

    // Top performers in subject
    const [topPerformers] = await query(
      `SELECT s.user_id, CONCAT(s.fname, ' ', s.lname) as student_name,
              sec.section_name,
              ROUND(AVG(g.final_grade), 2) as average
       FROM student_info s
       JOIN grade_records g ON s.user_id = g.user_id
       JOIN section_info sec ON s.section_id = sec.section_id
       WHERE g.sub_code = ? AND g.school_year = ?
       GROUP BY s.user_id
       HAVING average IS NOT NULL
       ORDER BY average DESC
       LIMIT 10`,
      [subCode, schoolYear]
    );
    stats.topPerformers = topPerformers;

    return stats;
  }

  /**
   * Get subject details with all related information
   */
  static async getWithDetails(subCode, schoolYear) {
    const subject = await this.findByCode(subCode, schoolYear);
    
    if (!subject) {
      return null;
    }

    const [sections, statistics] = await Promise.all([
      this.getSections(subCode, schoolYear),
      this.getStatistics(subCode, schoolYear)
    ]);

    return {
      ...subject,
      sections,
      statistics
    };
  }

  // ==================== BULK OPERATIONS ====================

  /**
   * Get subjects by year level
   */
  static async getByYearLevel(yearlevel, schoolYear) {
    const sql = `
      SELECT s.sub_code, s.sub_name, s.teacher_id, s.yearlevel, s.school_year,
             CONCAT(t.fname, ' ', t.lname) as teacher_name
      FROM subject_info s
      LEFT JOIN teacher_info t ON s.teacher_id = t.user_id
      WHERE s.yearlevel = ? AND s.school_year = ?
      ORDER BY s.sub_name
    `;
    return await query(sql, [yearlevel, schoolYear]);
  }

  /**
   * Get subjects taught by a teacher
   */
  static async getByTeacher(teacherId, schoolYear) {
    const sql = `
      SELECT DISTINCT s.sub_code, s.sub_name, s.yearlevel, s.school_year,
             COUNT(DISTINCT ssa.section_id) as section_count
      FROM subject_info s
      JOIN subject_section_assignments ssa ON s.sub_code = ssa.sub_code 
        AND s.school_year = ssa.school_year
      WHERE ssa.teacher_id = ? AND s.school_year = ?
      GROUP BY s.sub_code, s.school_year
      ORDER BY s.sub_name
    `;
    return await query(sql, [teacherId, schoolYear]);
  }

  /**
   * Copy subjects from one school year to another
   */
  static async copyToNewYear(fromSchoolYear, toSchoolYear) {
    return await transaction(async (connection) => {
      // Get all subjects from previous year
      const [subjects] = await connection.execute(
        'SELECT sub_code, sub_name, teacher_id, yearlevel FROM subject_info WHERE school_year = ?',
        [fromSchoolYear]
      );

      let copiedCount = 0;
      
      for (const subject of subjects) {
        try {
          await connection.execute(
            `INSERT INTO subject_info (sub_code, sub_name, teacher_id, yearlevel, school_year)
             VALUES (?, ?, ?, ?, ?)`,
            [subject.sub_code, subject.sub_name, subject.teacher_id, subject.yearlevel, toSchoolYear]
          );
          copiedCount++;
        } catch (error) {
          // Skip if duplicate (already exists)
          if (error.code !== 'ER_DUP_ENTRY') {
            throw error;
          }
        }
      }

      return { copiedCount, totalSubjects: subjects.length };
    });
  }

  /**
   * Bulk create subjects
   */
  static async bulkCreate(subjects, schoolYear) {
    return await transaction(async (connection) => {
      const results = [];

      for (const subject of subjects) {
        const { sub_code, sub_name, teacher_id, yearlevel } = subject;
        
        try {
          await connection.execute(
            `INSERT INTO subject_info (sub_code, sub_name, teacher_id, yearlevel, school_year)
             VALUES (?, ?, ?, ?, ?)`,
            [sub_code, sub_name, teacher_id || null, yearlevel, schoolYear]
          );
          results.push({ sub_code, status: 'created' });
        } catch (error) {
          results.push({ sub_code, status: 'failed', error: error.message });
        }
      }

      return results;
    });
  }

  // ==================== VALIDATION ====================

  /**
   * Check if subject code exists for school year
   */
  static async exists(subCode, schoolYear) {
    const result = await this.findByCode(subCode, schoolYear);
    return result !== null;
  }

  /**
   * Validate subject code format (alphanumeric)
   */
  static validateCodeFormat(subCode) {
    const pattern = /^[A-Z0-9\-]+$/;
    return pattern.test(subCode);
  }
}

module.exports = Subject;