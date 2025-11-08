const { query, transaction } = require('../config/database');

class SchoolYear {
  // ==================== BASIC CRUD OPERATIONS ====================

  /**
   * Get all school years
   */
  static async getAll() {
    const sql = `
      SELECT school_year, start_date, end_date, is_active, created_at
      FROM school_years
      ORDER BY start_date DESC
    `;
    return await query(sql);
  }

  /**
   * Get school year by ID
   */
  static async findById(schoolYear) {
    const sql = `
      SELECT school_year, start_date, end_date, is_active, created_at
      FROM school_years
      WHERE school_year = ?
    `;
    const results = await query(sql, [schoolYear]);
    return results[0] || null;
  }

  /**
   * Get active school year
   */
  static async getActive() {
    const sql = `
      SELECT school_year, start_date, end_date, is_active, created_at
      FROM school_years
      WHERE is_active = 1
      LIMIT 1
    `;
    const results = await query(sql);
    return results[0] || null;
  }

  /**
   * Create new school year
   */
  static async create(schoolYearData) {
    const { school_year, start_date, end_date, is_active } = schoolYearData;

    return await transaction(async (connection) => {
      // If setting as active, deactivate all others
      if (is_active) {
        await connection.execute(
          'UPDATE school_years SET is_active = 0'
        );
      }

      // Insert new school year
      await connection.execute(
        `INSERT INTO school_years (school_year, start_date, end_date, is_active)
         VALUES (?, ?, ?, ?)`,
        [school_year, start_date, end_date, is_active ? 1 : 0]
      );

      return { school_year };
    });
  }

  /**
   * Update school year
   */
  static async update(schoolYear, updateData) {
    const { start_date, end_date, is_active } = updateData;

    return await transaction(async (connection) => {
      // If setting as active, deactivate all others
      if (is_active) {
        await connection.execute(
          'UPDATE school_years SET is_active = 0 WHERE school_year != ?',
          [schoolYear]
        );
      }

      const updates = [];
      const params = [];

      if (start_date) {
        updates.push('start_date = ?');
        params.push(start_date);
      }
      if (end_date) {
        updates.push('end_date = ?');
        params.push(end_date);
      }
      if (is_active !== undefined) {
        updates.push('is_active = ?');
        params.push(is_active ? 1 : 0);
      }

      if (updates.length === 0) {
        return null;
      }

      params.push(schoolYear);
      const sql = `UPDATE school_years SET ${updates.join(', ')} WHERE school_year = ?`;

      await connection.execute(sql, params);
      return { school_year: schoolYear };
    });
  }

  /**
   * Delete school year
   */
  static async delete(schoolYear) {
    // Check if there are any dependent records
    const dependentChecks = await Promise.all([
      query('SELECT COUNT(*) as count FROM grading_periods WHERE school_year = ?', [schoolYear]),
      query('SELECT COUNT(*) as count FROM grade_records WHERE school_year = ?', [schoolYear]),
      query('SELECT COUNT(*) as count FROM section_info WHERE school_year = ?', [schoolYear]),
      query('SELECT COUNT(*) as count FROM subject_info WHERE school_year = ?', [schoolYear])
    ]);

    const hasDependencies = dependentChecks.some(result => result[0].count > 0);

    if (hasDependencies) {
      throw new Error('Cannot delete school year with existing records (grading periods, grades, sections, or subjects)');
    }

    const sql = 'DELETE FROM school_years WHERE school_year = ?';
    return await query(sql, [schoolYear]);
  }

  /**
   * Set active school year
   */
  static async setActive(schoolYear) {
    return await transaction(async (connection) => {
      // Deactivate all
      await connection.execute('UPDATE school_years SET is_active = 0');

      // Activate specified
      await connection.execute(
        'UPDATE school_years SET is_active = 1 WHERE school_year = ?',
        [schoolYear]
      );

      return { school_year: schoolYear };
    });
  }

  // ==================== STATISTICS & INFORMATION ====================

  /**
   * Get school year statistics
   */
  static async getStatistics(schoolYear) {
    const stats = {};

    // Total students enrolled
    const [studentCount] = await query(
      `SELECT COUNT(DISTINCT s.user_id) as count
       FROM student_info s
       JOIN section_info sec ON s.section_id = sec.section_id
       WHERE sec.school_year = ? AND s.status_enroll = 'Enrolled'`,
      [schoolYear]
    );
    stats.totalStudents = studentCount[0].count;

    // Total teachers assigned
    const [teacherCount] = await query(
      `SELECT COUNT(DISTINCT teacher_id) as count
       FROM subject_section_assignments
       WHERE school_year = ?`,
      [schoolYear]
    );
    stats.totalTeachers = teacherCount[0].count;

    // Total sections
    const [sectionCount] = await query(
      `SELECT COUNT(*) as count
       FROM section_info
       WHERE school_year = ?`,
      [schoolYear]
    );
    stats.totalSections = sectionCount[0].count;

    // Total subjects
    const [subjectCount] = await query(
      `SELECT COUNT(*) as count
       FROM subject_info
       WHERE school_year = ?`,
      [schoolYear]
    );
    stats.totalSubjects = subjectCount[0].count;

    // Total grading periods
    const [periodCount] = await query(
      `SELECT COUNT(*) as count
       FROM grading_periods
       WHERE school_year = ?`,
      [schoolYear]
    );
    stats.totalGradingPeriods = periodCount[0].count;

    // Total grade records
    const [gradeCount] = await query(
      `SELECT COUNT(*) as count
       FROM grade_records
       WHERE school_year = ?`,
      [schoolYear]
    );
    stats.totalGradeRecords = gradeCount[0].count;

    // Students by level
    const [studentsByLevel] = await query(
      `SELECT s.yearlevel, COUNT(DISTINCT s.user_id) as count
       FROM student_info s
       JOIN section_info sec ON s.section_id = sec.section_id
       WHERE sec.school_year = ? AND s.status_enroll = 'Enrolled'
       GROUP BY s.yearlevel
       ORDER BY s.yearlevel`,
      [schoolYear]
    );
    stats.studentsByLevel = studentsByLevel;

    // Average grades by level
    const [avgGradesByLevel] = await query(
      `SELECT yearlevel, ROUND(AVG(final_grade), 2) as average
       FROM grade_records
       WHERE school_year = ?
       GROUP BY yearlevel
       ORDER BY yearlevel`,
      [schoolYear]
    );
    stats.averageGradesByLevel = avgGradesByLevel;

    return stats;
  }

  /**
   * Get school year with related data
   */
  static async getWithDetails(schoolYear) {
    const schoolYearData = await this.findById(schoolYear);
    
    if (!schoolYearData) {
      return null;
    }

    // Get grading periods
    const gradingPeriods = await query(
      `SELECT period_id, yearlevel, grading_period, period_type, 
              start_date, end_date, grade_input_start, grade_input_end, is_open
       FROM grading_periods
       WHERE school_year = ?
       ORDER BY yearlevel, period_id`,
      [schoolYear]
    );

    // Get sections
    const sections = await query(
      `SELECT section_id, section_name, yearlevel, adviser_id,
              max_capacity, current_count
       FROM section_info
       WHERE school_year = ?
       ORDER BY yearlevel, section_name`,
      [schoolYear]
    );

    // Get statistics
    const statistics = await this.getStatistics(schoolYear);

    return {
      ...schoolYearData,
      gradingPeriods,
      sections,
      statistics
    };
  }

  /**
   * Check if school year exists
   */
  static async exists(schoolYear) {
    const result = await this.findById(schoolYear);
    return result !== null;
  }

  /**
   * Validate school year format (YYYY-YYYY)
   */
  static validateFormat(schoolYear) {
    const pattern = /^\d{4}-\d{4}$/;
    if (!pattern.test(schoolYear)) {
      return false;
    }

    const [startYear, endYear] = schoolYear.split('-').map(Number);
    return endYear === startYear + 1;
  }

  /**
   * Generate next school year string
   */
  static generateNext(currentSchoolYear) {
    const [startYear] = currentSchoolYear.split('-').map(Number);
    const nextStart = startYear + 1;
    const nextEnd = nextStart + 1;
    return `${nextStart}-${nextEnd}`;
  }

  // ==================== ADVANCED OPERATIONS ====================

  /**
   * Copy structure from previous school year (sections, subjects)
   * This is useful when setting up a new school year
   */
  static async copyStructureFrom(fromSchoolYear, toSchoolYear) {
    return await transaction(async (connection) => {
      // Copy sections (without students)
      const [sections] = await connection.execute(
        `SELECT section_name, yearlevel, adviser_id, max_capacity
         FROM section_info
         WHERE school_year = ?`,
        [fromSchoolYear]
      );

      for (const section of sections) {
        await connection.execute(
          `INSERT INTO section_info (section_name, yearlevel, school_year, adviser_id, max_capacity, current_count)
           VALUES (?, ?, ?, ?, ?, 0)`,
          [section.section_name, section.yearlevel, toSchoolYear, section.adviser_id, section.max_capacity]
        );
      }

      // Copy subjects
      const [subjects] = await connection.execute(
        `SELECT sub_code, sub_name, teacher_id, yearlevel
         FROM subject_info
         WHERE school_year = ?`,
        [fromSchoolYear]
      );

      for (const subject of subjects) {
        await connection.execute(
          `INSERT INTO subject_info (sub_code, sub_name, teacher_id, yearlevel, school_year)
           VALUES (?, ?, ?, ?, ?)`,
          [subject.sub_code, subject.sub_name, subject.teacher_id, subject.yearlevel, toSchoolYear]
        );
      }

      // Copy subject-section assignments
      const [assignments] = await connection.execute(
        `SELECT sub_code, teacher_id, section_id, yearlevel
         FROM subject_section_assignments ssa
         JOIN section_info sec ON ssa.section_id = sec.section_id
         WHERE ssa.school_year = ?`,
        [fromSchoolYear]
      );

      // Get new section IDs mapping
      const [newSections] = await connection.execute(
        `SELECT section_id, section_name, yearlevel
         FROM section_info
         WHERE school_year = ?`,
        [toSchoolYear]
      );

      const [oldSections] = await connection.execute(
        `SELECT section_id, section_name, yearlevel
         FROM section_info
         WHERE school_year = ?`,
        [fromSchoolYear]
      );

      // Create mapping
      const sectionMapping = {};
      oldSections.forEach(oldSec => {
        const newSec = newSections.find(
          s => s.section_name === oldSec.section_name && s.yearlevel === oldSec.yearlevel
        );
        if (newSec) {
          sectionMapping[oldSec.section_id] = newSec.section_id;
        }
      });

      // Insert assignments with new section IDs
      for (const assignment of assignments) {
        const newSectionId = sectionMapping[assignment.section_id];
        if (newSectionId) {
          await connection.execute(
            `INSERT INTO subject_section_assignments (sub_code, teacher_id, section_id, yearlevel, school_year)
             VALUES (?, ?, ?, ?, ?)`,
            [assignment.sub_code, assignment.teacher_id, newSectionId, assignment.yearlevel, toSchoolYear]
          );
        }
      }

      return {
        sectionsCopied: sections.length,
        subjectsCopied: subjects.length,
        assignmentsCopied: assignments.length
      };
    });
  }

  /**
   * Get school year comparison (compare two school years)
   */
  static async compareSchoolYears(schoolYear1, schoolYear2) {
    const [stats1, stats2] = await Promise.all([
      this.getStatistics(schoolYear1),
      this.getStatistics(schoolYear2)
    ]);

    return {
      schoolYear1: {
        year: schoolYear1,
        ...stats1
      },
      schoolYear2: {
        year: schoolYear2,
        ...stats2
      },
      comparison: {
        studentGrowth: stats2.totalStudents - stats1.totalStudents,
        sectionGrowth: stats2.totalSections - stats1.totalSections,
        teacherGrowth: stats2.totalTeachers - stats1.totalTeachers,
        gradeRecordGrowth: stats2.totalGradeRecords - stats1.totalGradeRecords
      }
    };
  }
}

module.exports = SchoolYear;