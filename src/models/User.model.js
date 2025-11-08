const { query, transaction } = require('../config/database');
const bcrypt = require('bcrypt');

class User {
  // Find user by email
  static async findByEmail(email) {
    const sql = `
      SELECT u.*, 
        CASE 
          WHEN u.role = 'Student' THEN s.fname
          WHEN u.role IN ('Teacher', 'Adviser') THEN t.fname
          WHEN u.role = 'Admin' THEN a.fname
        END as fname,
        CASE 
          WHEN u.role = 'Student' THEN s.lname
          WHEN u.role IN ('Teacher', 'Adviser') THEN t.lname
          WHEN u.role = 'Admin' THEN a.lname
        END as lname,
        CASE 
          WHEN u.role = 'Student' THEN s.mname
          WHEN u.role IN ('Teacher', 'Adviser') THEN t.mname
          WHEN u.role = 'Admin' THEN a.mname
        END as mname
      FROM tblusers u
      LEFT JOIN student_info s ON u.user_id = s.user_id AND u.role = 'Student'
      LEFT JOIN teacher_info t ON u.user_id = t.user_id AND u.role IN ('Teacher', 'Adviser')
      LEFT JOIN admin_info a ON u.user_id = a.user_id AND u.role = 'Admin'
      WHERE u.email = ?
    `;
    const results = await query(sql, [email]);
    return results[0] || null;
  }

  // Find user by ID
  static async findById(userId) {
    const sql = `
      SELECT u.*, 
        CASE 
          WHEN u.role = 'Student' THEN s.fname
          WHEN u.role IN ('Teacher', 'Adviser') THEN t.fname
          WHEN u.role = 'Admin' THEN a.fname
        END as fname,
        CASE 
          WHEN u.role = 'Student' THEN s.lname
          WHEN u.role IN ('Teacher', 'Adviser') THEN t.lname
          WHEN u.role = 'Admin' THEN a.lname
        END as lname,
        CASE 
          WHEN u.role = 'Student' THEN s.mname
          WHEN u.role IN ('Teacher', 'Adviser') THEN t.mname
          WHEN u.role = 'Admin' THEN a.mname
        END as mname
      FROM tblusers u
      LEFT JOIN student_info s ON u.user_id = s.user_id AND u.role = 'Student'
      LEFT JOIN teacher_info t ON u.user_id = t.user_id AND u.role IN ('Teacher', 'Adviser')
      LEFT JOIN admin_info a ON u.user_id = a.user_id AND u.role = 'Admin'
      WHERE u.user_id = ?
    `;
    const results = await query(sql, [userId]);
    return results[0] || null;
  }

  // Compare password
  static async comparePassword(plainPassword, hashedPassword) {
    return await bcrypt.compare(plainPassword, hashedPassword);
  }

  // Hash password
  static async hashPassword(password) {
    const salt = await bcrypt.genSalt(10);
    return await bcrypt.hash(password, salt);
  }

  // Update last login
  static async updateLastLogin(userId) {
    const sql = 'UPDATE tblusers SET last_login = NOW() WHERE user_id = ?';
    return await query(sql, [userId]);
  }

  // Update password
  static async updatePassword(userId, newPassword) {
    const hashedPassword = await this.hashPassword(newPassword);
    const sql = 'UPDATE tblusers SET password = ?, updated_at = NOW() WHERE user_id = ?';
    return await query(sql, [hashedPassword, userId]);
  }

  // Check if email exists
  static async emailExists(email, excludeUserId = null) {
    let sql = 'SELECT user_id FROM tblusers WHERE email = ?';
    const params = [email];

    if (excludeUserId) {
      sql += ' AND user_id != ?';
      params.push(excludeUserId);
    }

    const results = await query(sql, params);
    return results.length > 0;
  }

  // Get user with full profile information
  static async getProfile(userId, role) {
    let sql;
    
    switch(role) {
      case 'Student':
        sql = `
          SELECT u.user_id, u.email, u.role, u.status, u.created_at, u.last_login,
                 s.fname, s.lname, s.mname, s.gender, s.date_of_birth,
                 s.yearlevel, s.section_name, s.section_id, s.strand, 
                 s.position, s.status_enroll
          FROM tblusers u
          JOIN student_info s ON u.user_id = s.user_id
          WHERE u.user_id = ?
        `;
        break;
      
      case 'Teacher':
      case 'Adviser':
        sql = `
          SELECT u.user_id, u.email, u.role, u.status, u.created_at, u.last_login,
                 t.fname, t.lname, t.mname, t.position, t.qualification,
                 t.hire_date, t.employment_status
          FROM tblusers u
          JOIN teacher_info t ON u.user_id = t.user_id
          WHERE u.user_id = ?
        `;
        break;
      
      case 'Admin':
        sql = `
          SELECT u.user_id, u.email, u.role, u.status, u.created_at, u.last_login,
                 a.fname, a.lname, a.mname, a.position
          FROM tblusers u
          JOIN admin_info a ON u.user_id = a.user_id
          WHERE u.user_id = ?
        `;
        break;
      
      default:
        return null;
    }

    const results = await query(sql, [userId]);
    return results[0] || null;
  }

  // Get all users with pagination and filters
  static async getAll(filters = {}) {
    let sql = `
      SELECT u.user_id, u.email, u.role, u.status, u.last_login, u.created_at,
        CASE 
          WHEN u.role = 'Student' THEN s.fname
          WHEN u.role IN ('Teacher', 'Adviser') THEN t.fname
          WHEN u.role = 'Admin' THEN a.fname
        END as fname,
        CASE 
          WHEN u.role = 'Student' THEN s.lname
          WHEN u.role IN ('Teacher', 'Adviser') THEN t.lname
          WHEN u.role = 'Admin' THEN a.lname
        END as lname
      FROM tblusers u
      LEFT JOIN student_info s ON u.user_id = s.user_id AND u.role = 'Student'
      LEFT JOIN teacher_info t ON u.user_id = t.user_id AND u.role IN ('Teacher', 'Adviser')
      LEFT JOIN admin_info a ON u.user_id = a.user_id AND u.role = 'Admin'
      WHERE 1=1
    `;
    
    const params = [];

    if (filters.role) {
      sql += ' AND u.role = ?';
      params.push(filters.role);
    }

    if (filters.status) {
      sql += ' AND u.status = ?';
      params.push(filters.status);
    }

    if (filters.search) {
      sql += ` AND (u.email LIKE ? OR u.user_id LIKE ?)`;
      params.push(`%${filters.search}%`, `%${filters.search}%`);
    }

    sql += ' ORDER BY u.created_at DESC';

    if (filters.limit && filters.offset !== undefined) {
      sql += ' LIMIT ? OFFSET ?';
      params.push(parseInt(filters.limit), parseInt(filters.offset));
    }

    return await query(sql, params);
  }

  // Count users with filters
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM tblusers WHERE 1=1';
    const params = [];

    if (filters.role) {
      sql += ' AND role = ?';
      params.push(filters.role);
    }

    if (filters.status) {
      sql += ' AND status = ?';
      params.push(filters.status);
    }

    if (filters.search) {
      sql += ' AND (email LIKE ? OR user_id LIKE ?)';
      params.push(`%${filters.search}%`, `%${filters.search}%`);
    }

    const results = await query(sql, params);
    return results[0].total;
  }

  // Update user status
  static async updateStatus(userId, status) {
    const sql = 'UPDATE tblusers SET status = ?, updated_at = NOW() WHERE user_id = ?';
    return await query(sql, [status, userId]);
  }
}

module.exports = User;
