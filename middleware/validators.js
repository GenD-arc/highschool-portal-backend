const { validationResult, body, param, query } = require('express-validator');

// Middleware to check validation results
exports.validate = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array().map(err => ({
        field: err.param,
        message: err.msg
      }))
    });
  }
  
  next();
};

// Common validation rules
exports.loginValidation = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters')
];

exports.userIdValidation = [
  param('userId')
    .trim()
    .notEmpty()
    .withMessage('User ID is required')
    .matches(/^(SID|TID|ADM)-\d+$/)
    .withMessage('Invalid user ID format')
];

exports.createStudentValidation = [
  body('fname')
    .trim()
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ max: 50 })
    .withMessage('First name must not exceed 50 characters'),
  body('lname')
    .trim()
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ max: 50 })
    .withMessage('Last name must not exceed 50 characters'),
  body('mname')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Middle name must not exceed 50 characters'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  body('gender')
    .isIn(['Male', 'Female', 'Other'])
    .withMessage('Gender must be Male, Female, or Other'),
  body('date_of_birth')
    .optional()
    .isISO8601()
    .withMessage('Invalid date format for date of birth'),
  body('yearlevel')
    .notEmpty()
    .withMessage('Year level is required')
    .isIn(['7', '8', '9', '10', '11', '12'])
    .withMessage('Year level must be between 7 and 12'),
  body('section_id')
    .optional()
    .isInt()
    .withMessage('Section ID must be an integer'),
  body('strand')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Strand must not exceed 50 characters'),
  body('position')
    .isIn(['JHS', 'SHS'])
    .withMessage('Position must be JHS or SHS')
];

exports.createTeacherValidation = [
  body('fname')
    .trim()
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ max: 50 })
    .withMessage('First name must not exceed 50 characters'),
  body('lname')
    .trim()
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ max: 50 })
    .withMessage('Last name must not exceed 50 characters'),
  body('mname')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Middle name must not exceed 50 characters'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  body('position')
    .isIn(['Adviser', 'Subject Teacher', 'Head Teacher'])
    .withMessage('Invalid position'),
  body('qualification')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Qualification must not exceed 100 characters'),
  body('hire_date')
    .optional()
    .isISO8601()
    .withMessage('Invalid date format for hire date'),
  body('employment_status')
    .optional()
    .isIn(['Full-time', 'Part-time', 'Contract', 'Resigned'])
    .withMessage('Invalid employment status')
];

exports.gradeSubmissionValidation = [
  body('grades')
    .isArray({ min: 1 })
    .withMessage('Grades must be an array with at least one entry'),
  body('grades.*.user_id')
    .trim()
    .notEmpty()
    .withMessage('Student user_id is required'),
  body('grades.*.final_grade')
    .isFloat({ min: 0, max: 100 })
    .withMessage('Grade must be between 0 and 100'),
  body('grades.*.remarks')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Remarks must not exceed 50 characters')
];

exports.createSectionValidation = [
  body('section_name')
    .trim()
    .notEmpty()
    .withMessage('Section name is required')
    .isLength({ max: 50 })
    .withMessage('Section name must not exceed 50 characters'),
  body('yearlevel')
    .notEmpty()
    .withMessage('Year level is required')
    .isIn(['7', '8', '9', '10', '11', '12'])
    .withMessage('Year level must be between 7 and 12'),
  body('school_year')
    .trim()
    .notEmpty()
    .withMessage('School year is required')
    .matches(/^\d{4}-\d{4}$/)
    .withMessage('School year must be in format YYYY-YYYY'),
  body('adviser_id')
    .optional()
    .trim()
    .matches(/^TID-\d+$/)
    .withMessage('Invalid adviser ID format'),
  body('max_capacity')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Max capacity must be between 1 and 100')
];

exports.createSubjectValidation = [
  body('sub_code')
    .trim()
    .notEmpty()
    .withMessage('Subject code is required')
    .isLength({ max: 20 })
    .withMessage('Subject code must not exceed 20 characters'),
  body('sub_name')
    .trim()
    .notEmpty()
    .withMessage('Subject name is required')
    .isLength({ max: 100 })
    .withMessage('Subject name must not exceed 100 characters'),
  body('teacher_id')
    .optional()
    .trim()
    .matches(/^TID-\d+$/)
    .withMessage('Invalid teacher ID format'),
  body('yearlevel')
    .notEmpty()
    .withMessage('Year level is required')
    .isIn(['7', '8', '9', '10', '11', '12'])
    .withMessage('Year level must be between 7 and 12'),
  body('school_year')
    .trim()
    .notEmpty()
    .withMessage('School year is required')
    .matches(/^\d{4}-\d{4}$/)
    .withMessage('School year must be in format YYYY-YYYY')
];

exports.createGradingPeriodValidation = [
  body('school_year')
    .trim()
    .notEmpty()
    .withMessage('School year is required')
    .matches(/^\d{4}-\d{4}$/)
    .withMessage('School year must be in format YYYY-YYYY'),
  body('yearlevel')
    .notEmpty()
    .withMessage('Year level is required'),
  body('grading_period')
    .trim()
    .notEmpty()
    .withMessage('Grading period is required'),
  body('period_type')
    .isIn(['Quarter', 'Semester'])
    .withMessage('Period type must be Quarter or Semester'),
  body('start_date')
    .isISO8601()
    .withMessage('Invalid start date format'),
  body('end_date')
    .isISO8601()
    .withMessage('Invalid end date format'),
  body('grade_input_start')
    .optional()
    .isISO8601()
    .withMessage('Invalid grade input start date format'),
  body('grade_input_end')
    .optional()
    .isISO8601()
    .withMessage('Invalid grade input end date format')
];

exports.paginationValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
];
