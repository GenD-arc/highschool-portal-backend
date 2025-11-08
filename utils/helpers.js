const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

/**
 * Generate JWT Token
 * @param {string} id - User ID
 * @returns {string} JWT token
 */
exports.generateToken = (id) => {
  return jwt.sign(
    { id },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRE || '7d'
    }
  );
};

/**
 * Hash password using bcrypt
 * @param {string} password - Plain text password
 * @returns {Promise<string>} Hashed password
 */
exports.hashPassword = async (password) => {
  const rounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
  return await bcrypt.hash(password, rounds);
};

/**
 * Compare password with hash
 * @param {string} password - Plain text password
 * @param {string} hash - Hashed password
 * @returns {Promise<boolean>} Match result
 */
exports.comparePassword = async (password, hash) => {
  return await bcrypt.compare(password, hash);
};

/**
 * Generate next user ID based on role
 * @param {string} role - User role (Student, Teacher, Admin)
 * @param {number} lastId - Last ID number
 * @returns {string} New user ID
 */
exports.generateUserId = (role, lastId = 0) => {
  let prefix;
  
  switch (role) {
    case 'Student':
      prefix = 'SID';
      break;
    case 'Teacher':
    case 'Adviser':
      prefix = 'TID';
      break;
    case 'Admin':
      prefix = 'ADM';
      break;
    default:
      throw new Error('Invalid role');
  }
  
  const nextId = (lastId + 1).toString().padStart(3, '0');
  return `${prefix}-${nextId}`;
};

/**
 * Calculate academic achievements based on average
 * @param {number} average - Student's average grade
 * @returns {string} Achievement level
 */
exports.calculateAchievement = (average) => {
  if (average >= 98) {
    return 'With Highest Honors';
  } else if (average >= 95) {
    return 'With High Honors';
  } else if (average >= 90) {
    return 'With Honors';
  } else {
    return '----';
  }
};

/**
 * Calculate average from grades array
 * @param {Array<number>} grades - Array of grades
 * @returns {number} Average rounded to 2 decimal places
 */
exports.calculateAverage = (grades) => {
  if (!grades || grades.length === 0) return 0;
  
  const sum = grades.reduce((acc, grade) => acc + parseFloat(grade), 0);
  return Math.round((sum / grades.length) * 100) / 100;
};

/**
 * Format date to MySQL datetime
 * @param {Date} date - JavaScript Date object
 * @returns {string} Formatted date string
 */
exports.formatDateForMySQL = (date) => {
  return date.toISOString().slice(0, 19).replace('T', ' ');
};

/**
 * Pagination helper
 * @param {number} page - Current page
 * @param {number} limit - Items per page
 * @returns {Object} Pagination object with offset and limit
 */
exports.getPagination = (page = 1, limit = 10) => {
  const offset = (page - 1) * limit;
  return {
    offset: parseInt(offset),
    limit: parseInt(limit)
  };
};

/**
 * Build pagination response
 * @param {number} totalRecords - Total number of records
 * @param {number} page - Current page
 * @param {number} limit - Items per page
 * @returns {Object} Pagination metadata
 */
exports.buildPaginationResponse = (totalRecords, page, limit) => {
  const totalPages = Math.ceil(totalRecords / limit);
  
  return {
    currentPage: parseInt(page),
    totalPages,
    totalRecords,
    limit: parseInt(limit),
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1
  };
};

/**
 * Check if grading period is currently open
 * @param {Date} startDate - Grade input start date
 * @param {Date} endDate - Grade input end date
 * @returns {boolean} Whether grading period is open
 */
exports.isGradingPeriodOpen = (startDate, endDate) => {
  const now = new Date();
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  return now >= start && now <= end;
};

/**
 * Validate school year format
 * @param {string} schoolYear - School year in format YYYY-YYYY
 * @returns {boolean} Whether format is valid
 */
exports.validateSchoolYear = (schoolYear) => {
  const pattern = /^\d{4}-\d{4}$/;
  
  if (!pattern.test(schoolYear)) {
    return false;
  }
  
  const [startYear, endYear] = schoolYear.split('-').map(Number);
  return endYear === startYear + 1;
};

/**
 * Get current school year based on date
 * @returns {string} Current school year in format YYYY-YYYY
 */
exports.getCurrentSchoolYear = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 0-indexed
  
  // Assuming school year starts in August
  if (month >= 8) {
    return `${year}-${year + 1}`;
  } else {
    return `${year - 1}-${year}`;
  }
};

/**
 * Sanitize string to prevent SQL injection in LIKE queries
 * @param {string} str - Input string
 * @returns {string} Sanitized string
 */
exports.sanitizeLikeString = (str) => {
  return str.replace(/[%_]/g, '\\$&');
};

/**
 * Build search query for multiple fields
 * @param {string} searchTerm - Search term
 * @param {Array<string>} fields - Fields to search
 * @returns {Object} WHERE clause and parameters
 */
exports.buildSearchQuery = (searchTerm, fields) => {
  if (!searchTerm || !fields || fields.length === 0) {
    return { where: '', params: [] };
  }
  
  const sanitized = exports.sanitizeLikeString(searchTerm);
  const conditions = fields.map(field => `${field} LIKE ?`).join(' OR ');
  const params = fields.map(() => `%${sanitized}%`);
  
  return {
    where: `(${conditions})`,
    params
  };
};

/**
 * Format error response
 * @param {string} message - Error message
 * @param {number} statusCode - HTTP status code
 * @param {Array} errors - Additional error details
 * @returns {Object} Formatted error response
 */
exports.errorResponse = (message, statusCode = 500, errors = []) => {
  return {
    success: false,
    message,
    statusCode,
    ...(errors.length > 0 && { errors })
  };
};

/**
 * Format success response
 * @param {string} message - Success message
 * @param {*} data - Response data
 * @param {Object} meta - Additional metadata
 * @returns {Object} Formatted success response
 */
exports.successResponse = (message, data = null, meta = {}) => {
  const response = {
    success: true,
    message
  };
  
  if (data !== null) {
    response.data = data;
  }
  
  if (Object.keys(meta).length > 0) {
    response.meta = meta;
  }
  
  return response;
};
