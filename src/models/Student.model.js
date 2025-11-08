const { query } = require('../config/database');

class Student {
  // Get student details with section information
  static async findById(studentId) {
    const sql = `
      SELECT s.*, sec.section_name, sec.yearlevel
      FROM student_info s
      LEFT JOIN section_info sec ON s.section_id = sec.section_id
      WHERE s.user_id = ?
    `;
    const results = await query(sql, [studentId]);
    return results[0] || null;
  }

  // Get all students with pagination and filters
  static async getAll(filters = {}) {
    let sql = `
      SELECT s.user_id, s.fname, s.lname, s.mname, s.email, s.gender,
             s.yearlevel, s.section_name, s.section_id, s.strand, 
             s.position, s.status_enroll, s.date_of_birth
      FROM student_info s
      WHERE 1=1
    `;
    const params = [];

    if (filters.yearlevel) {
      sql += ' AND s.yearlevel = ?';
      params.push(filters.yearlevel);
    }

    if (filters.section_id) {
      sql += ' AND s.section_id = ?';
      params.push(filters.section_id);
    }

    if (filters.position) {
      sql += ' AND s.position = ?';
      params.push(filters.position);
    }

    if (filters.status_enroll) {
      sql += ' AND s.status_enroll = ?';
      params.push(filters.status_enroll);
    }

    if (filters.search) {
      sql += ' AND (s.fname LIKE ? OR s.lname LIKE ? OR s.user_id LIKE ? OR s.email LIKE ?)';
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    sql += ' ORDER BY s.lname, s.fname';

    if (filters.limit && filters.offset !== undefined) {
      sql += ' LIMIT ? OFFSET ?';
      params.push(parseInt(filters.limit), parseInt(filters.offset));
    }

    return await query(sql, params);
  }

  // Count students with filters
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM student_info WHERE 1=1';
    const params = [];

    if (filters.yearlevel) {
      sql += ' AND yearlevel = ?';
      params.push(filters.yearlevel);
    }

    if (filters.section_id) {
      sql += ' AND section_id = ?';
      params.push(filters.section_id);
    }

    if (filters.position) {
      sql += ' AND position = ?';
      params.push(filters.position);
    }

    if (filters.status_enroll) {
      sql += ' AND status_enroll = ?';
      params.push(filters.status_enroll);
    }

    if (filters.search) {
      sql += ' AND (fname LIKE ? OR lname LIKE ? OR user_id LIKE ? OR email LIKE ?)';
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    const results = await query(sql, params);
    return results[0].total;
  }

  // Get student grades by school year and grading period
  static async getGrades(studentId, schoolYear, periodId = null) {
    let sql = `
      SELECT g.grade_id, g.sub_code, s.sub_name, g.final_grade, g.remarks,
             g.grading_period, g.yearlevel, g.school_year,
             t.fname as teacher_fname, t.lname as teacher_lname
      FROM grade_records g
      JOIN subject_info s ON g.sub_code = s.sub_code
      LEFT JOIN teacher_info t ON g.teacher_id = t.user_id
      WHERE g.user_id = ? AND g.school_year = ?
    `;
    const params = [studentId, schoolYear];

    if (periodId) {
      sql += ' AND g.period_id = ?';
      params.push(periodId);
    }

    sql += ' ORDER BY g.grading_period, s.sub_name';

    return await query(sql, params);
  }

  // Get student achievements/honors
  static async getAchievements(studentId, schoolYear = null) {
    let sql = `
      SELECT a.achievement_id, a.school_year, a.yearlevel, a.grading_period,
             a.average, a.achievement, a.total_subjects, a.graded_subjects
      FROM student_achievements a
      WHERE a.user_id = ?
    `;
    const params = [studentId];

    if (schoolYear) {
      sql += ' AND a.school_year = ?';
      params.push(schoolYear);
    }

    sql += ' ORDER BY a.school_year DESC, a.period_id';

    return await query(sql, params);
  }

  // Get student's subjects for current enrollment
  static async getSubjects(studentId) {
    const sql = `
      SELECT DISTINCT s.sub_code, s.sub_name, s.yearlevel, s.school_year,
             t.fname as teacher_fname, t.lname as teacher_lname, t.user_id as teacher_id
      FROM subject_section_assignments ssa
      JOIN subject_info s ON ssa.sub_code = s.sub_code
      JOIN teacher_info t ON ssa.teacher_id = t.user_id
      JOIN student_info st ON st.section_id = ssa.section_id
      WHERE st.user_id = ? AND st.status_enroll = 'Enrolled'
      ORDER BY s.sub_name
    `;
    return await query(sql, [studentId]);
  }

  // Get student's schedule (subjects by section)
  static async getSchedule(studentId) {
    const sql = `
      SELECT s.sub_code, s.sub_name, sec.section_name, sec.yearlevel,
             t.fname as teacher_fname, t.lname as teacher_lname
      FROM student_info st
      JOIN section_info sec ON st.section_id = sec.section_id
      JOIN subject_section_assignments ssa ON sec.section_id = ssa.section_id
      JOIN subject_info s ON ssa.sub_code = s.sub_code
      JOIN teacher_info t ON ssa.teacher_id = t.user_id
      WHERE st.user_id = ? AND st.status_enroll = 'Enrolled'
      ORDER BY s.sub_name
    `;
    return await query(sql, [studentId]);
  }

  // Get students by section
  static async getBySection(sectionId) {
    const sql = `
      SELECT s.user_id, s.fname, s.lname, s.mname, s.email, s.gender,
             s.yearlevel, s.section_name, s.status_enroll
      FROM student_info s
      WHERE s.section_id = ? AND s.status_enroll = 'Enrolled'
      ORDER BY s.lname, s.fname
    `;
    return await query(sql, [sectionId]);
  }

  // Update student enrollment status
  static async updateEnrollmentStatus(studentId, status) {
    const sql = 'UPDATE student_info SET status_enroll = ? WHERE user_id = ?';
    return await query(sql, [status, studentId]);
  }

  // Assign student to section
  static async assignToSection(studentId, sectionId, sectionName) {
    const sql = `
      UPDATE student_info 
      SET section_id = ?, section_name = ?
      WHERE user_id = ?
    `;
    return await query(sql, [sectionId, sectionName, studentId]);
  }
}

module.exports = Student;
