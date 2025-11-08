const db = require('../config/database');
const logger = require('../config/logger');
const {
  hashPassword,
  generateUserId,
  successResponse,
  errorResponse,
  getPagination,
  buildPaginationResponse,
  buildSearchQuery
} = require('../utils/helpers');

/**
 * @desc    Get all students
 * @route   GET /api/v1/students
 * @access  Private (Teacher, Adviser, Admin)
 */
exports.getAllStudents = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search, yearlevel, section_id, status_enroll } = req.query;
    const { offset, limit: queryLimit } = getPagination(page, limit);

    let whereConditions = [];
    let queryParams = [];

    // Build search query
    if (search) {
      const { where, params } = buildSearchQuery(search, [
        'si.fname',
        'si.lname',
        'si.mname',
        'si.email',
        'si.user_id'
      ]);
      whereConditions.push(where);
      queryParams.push(...params);
    }

    // Filter by year level
    if (yearlevel) {
      whereConditions.push('si.yearlevel = ?');
      queryParams.push(yearlevel);
    }

    // Filter by section
    if (section_id) {
      whereConditions.push('si.section_id = ?');
      queryParams.push(section_id);
    }

    // Filter by enrollment status
    if (status_enroll) {
      whereConditions.push('si.status_enroll = ?');
      queryParams.push(status_enroll);
    }

    const whereClause = whereConditions.length > 0
      ? `WHERE ${whereConditions.join(' AND ')}`
      : '';

    // Get total count
    const [[{ total }]] = await db.pool.query(
      `SELECT COUNT(*) as total FROM student_info si ${whereClause}`,
      queryParams
    );

    // Get students with pagination
    const [students] = await db.pool.query(
      `SELECT si.*, sec.section_name, u.email as user_email, u.status as account_status
       FROM student_info si
       LEFT JOIN section_info sec ON si.section_id = sec.section_id
       LEFT JOIN tblusers u ON si.user_id = u.user_id
       ${whereClause}
       ORDER BY si.yearlevel, si.lname, si.fname
       LIMIT ? OFFSET ?`,
      [...queryParams, queryLimit, offset]
    );

    const pagination = buildPaginationResponse(total, page, limit);

    res.status(200).json(
      successResponse('Students retrieved successfully', students, { pagination })
    );
  } catch (error) {
    logger.error('Get all students error:', error);
    next(error);
  }
};

/**
 * @desc    Get single student
 * @route   GET /api/v1/students/:userId
 * @access  Private
 */
exports.getStudent = async (req, res, next) => {
  try {
    const { userId } = req.params;

    const [students] = await db.pool.query(
      `SELECT si.*, sec.section_name, sec.adviser_id, u.email, u.status as account_status, u.last_login
       FROM student_info si
       LEFT JOIN section_info sec ON si.section_id = sec.section_id
       LEFT JOIN tblusers u ON si.user_id = u.user_id
       WHERE si.user_id = ?`,
      [userId]
    );

    if (!students || students.length === 0) {
      return res.status(404).json(
        errorResponse('Student not found', 404)
      );
    }

    res.status(200).json(
      successResponse('Student retrieved successfully', students[0])
    );
  } catch (error) {
    logger.error('Get student error:', error);
    next(error);
  }
};

/**
 * @desc    Create new student
 * @route   POST /api/v1/students
 * @access  Private/Admin
 */
exports.createStudent = async (req, res, next) => {
  try {
    const {
      fname,
      lname,
      mname,
      email,
      password,
      gender,
      date_of_birth,
      yearlevel,
      section_id,
      strand,
      position,
      status_enroll = 'Enrolled'
    } = req.body;

    // Check if email already exists
    const [existingUsers] = await db.pool.query(
      'SELECT user_id FROM tblusers WHERE email = ?',
      [email]
    );

    if (existingUsers && existingUsers.length > 0) {
      return res.status(400).json(
        errorResponse('Email already registered', 400)
      );
    }

    // Get last student ID
    const [lastStudents] = await db.pool.query(
      'SELECT user_id FROM tblusers WHERE user_id LIKE "SID-%" ORDER BY user_id DESC LIMIT 1'
    );

    const lastId = lastStudents.length > 0
      ? parseInt(lastStudents[0].user_id.split('-')[1])
      : 0;

    const newUserId = generateUserId('Student', lastId);

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Start transaction
    await db.transaction(async (connection) => {
      // Insert into tblusers
      await connection.query(
        'INSERT INTO tblusers (user_id, email, password, role, status) VALUES (?, ?, ?, ?, ?)',
        [newUserId, email, hashedPassword, 'Student', 'active']
      );

      // Get section name if section_id provided
      let section_name = null;
      if (section_id) {
        const [sections] = await connection.query(
          'SELECT section_name FROM section_info WHERE section_id = ?',
          [section_id]
        );
        if (sections && sections.length > 0) {
          section_name = sections[0].section_name;
          
          // Update section count
          await connection.query(
            'UPDATE section_info SET current_count = current_count + 1 WHERE section_id = ?',
            [section_id]
          );
        }
      }

      // Insert into student_info
      await connection.query(
        `INSERT INTO student_info 
         (user_id, fname, lname, mname, email, gender, date_of_birth, yearlevel, section_name, section_id, strand, position, status_enroll)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [newUserId, fname, lname, mname, email, gender, date_of_birth, yearlevel, section_name, section_id, strand, position, status_enroll]
      );
    });

    logger.info(`New student created: ${newUserId}`);

    res.status(201).json(
      successResponse('Student created successfully', {
        user_id: newUserId,
        email,
        fname,
        lname
      })
    );
  } catch (error) {
    logger.error('Create student error:', error);
    next(error);
  }
};

/**
 * @desc    Update student
 * @route   PUT /api/v1/students/:userId
 * @access  Private/Admin
 */
exports.updateStudent = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const updateFields = req.body;

    // Check if student exists
    const [students] = await db.pool.query(
      'SELECT * FROM student_info WHERE user_id = ?',
      [userId]
    );

    if (!students || students.length === 0) {
      return res.status(404).json(
        errorResponse('Student not found', 404)
      );
    }

    const currentStudent = students[0];

    // Build update query
    const allowedFields = [
      'fname', 'lname', 'mname', 'email', 'gender', 'date_of_birth',
      'yearlevel', 'section_id', 'strand', 'position', 'status_enroll'
    ];

    const updates = [];
    const values = [];

    for (const [key, value] of Object.entries(updateFields)) {
      if (allowedFields.includes(key) && value !== undefined) {
        updates.push(`${key} = ?`);
        values.push(value);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json(
        errorResponse('No valid fields to update', 400)
      );
    }

    values.push(userId);

    // Start transaction
    await db.transaction(async (connection) => {
      // Handle section change
      if (updateFields.section_id !== undefined) {
        // Decrease old section count
        if (currentStudent.section_id) {
          await connection.query(
            'UPDATE section_info SET current_count = current_count - 1 WHERE section_id = ?',
            [currentStudent.section_id]
          );
        }

        // Increase new section count and get section name
        if (updateFields.section_id) {
          const [sections] = await connection.query(
            'SELECT section_name FROM section_info WHERE section_id = ?',
            [updateFields.section_id]
          );
          
          if (sections && sections.length > 0) {
            updates.push('section_name = ?');
            values.splice(values.length - 1, 0, sections[0].section_name);
            
            await connection.query(
              'UPDATE section_info SET current_count = current_count + 1 WHERE section_id = ?',
              [updateFields.section_id]
            );
          }
        } else {
          updates.push('section_name = NULL');
        }
      }

      // Update student info
      await connection.query(
        `UPDATE student_info SET ${updates.join(', ')} WHERE user_id = ?`,
        values
      );

      // Update email in tblusers if provided
      if (updateFields.email) {
        await connection.query(
          'UPDATE tblusers SET email = ? WHERE user_id = ?',
          [updateFields.email, userId]
        );
      }
    });

    logger.info(`Student updated: ${userId}`);

    res.status(200).json(
      successResponse('Student updated successfully')
    );
  } catch (error) {
    logger.error('Update student error:', error);
    next(error);
  }
};

/**
 * @desc    Delete student
 * @route   DELETE /api/v1/students/:userId
 * @access  Private/Admin
 */
exports.deleteStudent = async (req, res, next) => {
  try {
    const { userId } = req.params;

    // Check if student exists
    const [students] = await db.pool.query(
      'SELECT section_id FROM student_info WHERE user_id = ?',
      [userId]
    );

    if (!students || students.length === 0) {
      return res.status(404).json(
        errorResponse('Student not found', 404)
      );
    }

    const section_id = students[0].section_id;

    // Start transaction
    await db.transaction(async (connection) => {
      // Decrease section count if applicable
      if (section_id) {
        await connection.query(
          'UPDATE section_info SET current_count = current_count - 1 WHERE section_id = ?',
          [section_id]
        );
      }

      // Delete from student_info
      await connection.query('DELETE FROM student_info WHERE user_id = ?', [userId]);

      // Delete from tblusers
      await connection.query('DELETE FROM tblusers WHERE user_id = ?', [userId]);
    });

    logger.info(`Student deleted: ${userId}`);

    res.status(200).json(
      successResponse('Student deleted successfully')
    );
  } catch (error) {
    logger.error('Delete student error:', error);
    next(error);
  }
};

/**
 * @desc    Get student grades
 * @route   GET /api/v1/students/:userId/grades
 * @access  Private
 */
exports.getStudentGrades = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { school_year, yearlevel, period_id } = req.query;

    let whereConditions = ['user_id = ?'];
    let queryParams = [userId];

    if (school_year) {
      whereConditions.push('school_year = ?');
      queryParams.push(school_year);
    }

    if (yearlevel) {
      whereConditions.push('yearlevel = ?');
      queryParams.push(yearlevel);
    }

    if (period_id) {
      whereConditions.push('period_id = ?');
      queryParams.push(period_id);
    }

    const [grades] = await db.pool.query(
      `SELECT gr.*, sub.sub_name, t.fname as teacher_fname, t.lname as teacher_lname,
              sec.section_name
       FROM grade_records gr
       LEFT JOIN subject_info sub ON gr.sub_code = sub.sub_code AND gr.school_year = sub.school_year
       LEFT JOIN teacher_info t ON gr.teacher_id = t.user_id
       LEFT JOIN section_info sec ON gr.section_id = sec.section_id
       WHERE ${whereConditions.join(' AND ')}
       ORDER BY gr.school_year DESC, gr.period_id, sub.sub_name`,
      queryParams
    );

    res.status(200).json(
      successResponse('Grades retrieved successfully', grades)
    );
  } catch (error) {
    logger.error('Get student grades error:', error);
    next(error);
  }
};

/**
 * @desc    Get student achievements
 * @route   GET /api/v1/students/:userId/achievements
 * @access  Private
 */
exports.getStudentAchievements = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { school_year, yearlevel } = req.query;

    let whereConditions = ['user_id = ?'];
    let queryParams = [userId];

    if (school_year) {
      whereConditions.push('school_year = ?');
      queryParams.push(school_year);
    }

    if (yearlevel) {
      whereConditions.push('yearlevel = ?');
      queryParams.push(yearlevel);
    }

    const [achievements] = await db.pool.query(
      `SELECT * FROM student_achievements
       WHERE ${whereConditions.join(' AND ')}
       ORDER BY school_year DESC, period_id`,
      queryParams
    );

    res.status(200).json(
      successResponse('Achievements retrieved successfully', achievements)
    );
  } catch (error) {
    logger.error('Get student achievements error:', error);
    next(error);
  }
};

/**
 * @desc    Get students by section
 * @route   GET /api/v1/students/section/:sectionId
 * @access  Private (Teacher, Adviser, Admin)
 */
exports.getStudentsBySection = async (req, res, next) => {
  try {
    const { sectionId } = req.params;

    const [students] = await db.pool.query(
      `SELECT si.*, u.email, u.status as account_status
       FROM student_info si
       LEFT JOIN tblusers u ON si.user_id = u.user_id
       WHERE si.section_id = ?
       ORDER BY si.lname, si.fname`,
      [sectionId]
    );

    res.status(200).json(
      successResponse('Students retrieved successfully', students)
    );
  } catch (error) {
    logger.error('Get students by section error:', error);
    next(error);
  }
};
