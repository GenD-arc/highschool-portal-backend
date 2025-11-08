# Project Structure Overview

## 📦 Complete Backend Project for High School Portal

This document provides an overview of all files created and their purposes.

---

## 📂 Root Files

### package.json
- **Purpose:** Node.js project configuration
- **Contains:** Dependencies, scripts, project metadata
- **Key Dependencies:**
  - express: Web framework
  - mysql2: MySQL database driver
  - jsonwebtoken: JWT authentication
  - bcrypt: Password hashing
  - joi: Input validation
  - winston: Logging

### server.js
- **Purpose:** Application entry point
- **Functions:**
  - Initializes Express app
  - Configures middleware
  - Sets up routes
  - Connects to database
  - Starts server

### .env.example
- **Purpose:** Environment variables template
- **Contains:** Configuration for database, JWT, CORS, etc.
- **Action Required:** Copy to `.env` and update with actual values

### .gitignore
- **Purpose:** Specifies files to ignore in version control
- **Includes:** node_modules, .env, logs, etc.

---

## 📁 src/config/

### database.js
- **Purpose:** Database connection and query utilities
- **Features:**
  - MySQL connection pool
  - Query helper functions
  - Transaction support
  - Error handling

---

## 📁 src/utils/

### AppError.js
- **Purpose:** Custom error class
- **Features:**
  - Consistent error structure
  - HTTP status code handling
  - Operational error identification

### ResponseHandler.js
- **Purpose:** Standardized API responses
- **Methods:**
  - success() - Success responses
  - error() - Error responses
  - paginated() - Paginated responses
  - created(), notFound(), etc.

### logger.js
- **Purpose:** Application logging with Winston
- **Features:**
  - File logging (combined.log, error.log)
  - Console logging in development
  - Log rotation
  - Different log levels

---

## 📁 src/middleware/

### auth.js
- **Purpose:** Authentication and authorization
- **Functions:**
  - protect() - Verify JWT token
  - authorize() - Role-based access control
  - checkOwnership() - Resource ownership verification
  - optionalAuth() - Optional authentication

### errorHandler.js
- **Purpose:** Global error handling middleware
- **Features:**
  - Catches all errors
  - Formats error responses
  - Logs errors
  - Different handling for development/production

### notFound.js
- **Purpose:** 404 handler for undefined routes
- **Function:** Returns 404 error for non-existent endpoints

### validation.js
- **Purpose:** Input validation middleware
- **Functions:**
  - validate() - Validate request body
  - validateQuery() - Validate query parameters
  - validateParams() - Validate URL parameters

---

## 📁 src/validators/

### auth.validators.js
- **Purpose:** Joi validation schemas for authentication
- **Schemas:**
  - loginSchema - Login validation
  - changePasswordSchema - Password change validation
  - updateProfileSchema - Profile update validation

---

## 📁 src/models/

### User.model.js
- **Purpose:** User-related database operations
- **Methods:**
  - findByEmail() - Find user by email
  - findById() - Find user by ID
  - comparePassword() - Verify password
  - hashPassword() - Hash password
  - updateLastLogin() - Update login timestamp
  - getProfile() - Get detailed profile
  - getAll() - Get all users with filters
  - count() - Count users

### Student.model.js
- **Purpose:** Student-related database operations
- **Methods:**
  - findById() - Get student details
  - getAll() - Get all students with filters
  - count() - Count students
  - getGrades() - Get student grades
  - getAchievements() - Get achievements
  - getSubjects() - Get enrolled subjects
  - getSchedule() - Get class schedule
  - getBySection() - Get students by section
  - updateEnrollmentStatus() - Update enrollment
  - assignToSection() - Assign to section

---

## 📁 src/controllers/

### auth.controller.js
- **Purpose:** Authentication business logic
- **Endpoints:**
  - login() - User login
  - getMe() - Get current user
  - changePassword() - Change password
  - logout() - User logout
  - updateProfile() - Update profile

### student.controller.js
- **Purpose:** Student operations business logic
- **Endpoints:**
  - getDashboard() - Student dashboard
  - getGrades() - Get grades
  - getAchievements() - Get achievements
  - getSubjects() - Get subjects
  - getSchedule() - Get schedule
  - getAllStudents() - Admin: Get all students
  - getStudentById() - Admin: Get student details
  - getStudentsBySection() - Get section students

---

## 📁 src/routes/

### auth.routes.js
- **Purpose:** Authentication route definitions
- **Routes:**
  - POST /login - User login
  - GET /me - Get profile
  - POST /logout - Logout
  - PUT /change-password - Change password
  - PUT /profile - Update profile

### student.routes.js
- **Purpose:** Student route definitions
- **Routes:**
  - GET /dashboard - Student dashboard
  - GET /grades - Get grades
  - GET /achievements - Get achievements
  - GET /subjects - Get subjects
  - GET /schedule - Get schedule
  - GET / - Get all students (Admin)
  - GET /:id - Get student by ID (Admin)
  - GET /section/:sectionId - Get by section

### teacher.routes.js
- **Purpose:** Teacher route definitions
- **Status:** Placeholder - To be implemented
- **Planned Routes:**
  - GET /dashboard
  - GET /subjects
  - GET /sections

### adviser.routes.js
- **Purpose:** Adviser route definitions
- **Status:** Placeholder - To be implemented

### admin.routes.js
- **Purpose:** Admin route definitions
- **Status:** Placeholder - To be implemented

### grade.routes.js
- **Purpose:** Grade management routes
- **Status:** Placeholder - To be implemented

### section.routes.js
- **Purpose:** Section management routes
- **Status:** Placeholder - To be implemented

### subject.routes.js
- **Purpose:** Subject management routes
- **Status:** Placeholder - To be implemented

### schoolYear.routes.js
- **Purpose:** School year management routes
- **Status:** Placeholder - To be implemented

### gradingPeriod.routes.js
- **Purpose:** Grading period management routes
- **Status:** Placeholder - To be implemented

---

## 📄 Documentation Files

### README.md
- **Purpose:** Main project documentation
- **Contains:**
  - Features overview
  - Installation instructions
  - API endpoints summary
  - Usage examples
  - Security best practices
  - Deployment guide

### API_DOCUMENTATION.md
- **Purpose:** Detailed API documentation
- **Contains:**
  - Complete endpoint specifications
  - Request/response examples
  - Error handling
  - Authentication details
  - Testing examples

### QUICKSTART.md
- **Purpose:** Quick setup guide
- **Contains:**
  - 5-minute setup steps
  - Default test accounts
  - Common commands
  - Troubleshooting tips

---

## 🎯 Implementation Status

### ✅ Completed
- Project structure and configuration
- Database connection and utilities
- Authentication system (login, JWT, password management)
- User management
- Student operations (grades, achievements, subjects, schedule)
- Error handling and logging
- Input validation
- Security middleware (helmet, CORS, rate limiting)
- Comprehensive documentation

### 🚧 Ready for Implementation
The following routes are set up with placeholders and ready for you to implement:

1. **Teacher Operations**
   - Grade submission
   - View assigned subjects and sections
   - Submit reattempt requests
   - View student grades

2. **Adviser Operations**
   - Section management
   - Monitor section students
   - View section performance

3. **Admin Operations**
   - User management (create, update, delete)
   - School year configuration
   - Grading period setup
   - Section creation and management
   - Subject catalog management
   - Teacher-subject assignments
   - Grade submission approval
   - Reattempt request management
   - System reports and analytics

4. **Grade Management**
   - Submit grades
   - Update grades (with permissions)
   - Bulk grade submission
   - Grade calculation
   - Achievement calculation

5. **Additional Features**
   - Email notifications
   - File uploads
   - Advanced reporting
   - Audit logs

---

## 🔧 How to Extend

### Adding a New Endpoint

1. **Create/Update Model** (if needed)
   ```javascript
   // src/models/YourModel.model.js
   static async yourMethod() {
     const sql = 'SELECT * FROM your_table WHERE condition = ?';
     return await query(sql, [params]);
   }
   ```

2. **Create/Update Controller**
   ```javascript
   // src/controllers/your.controller.js
   exports.yourEndpoint = async (req, res, next) => {
     const data = await YourModel.yourMethod();
     return ResponseHandler.success(res, data, 'Success message');
   };
   ```

3. **Add Route**
   ```javascript
   // src/routes/your.routes.js
   router.get('/your-endpoint', 
     protect, 
     authorize('role'), 
     yourController.yourEndpoint
   );
   ```

4. **Add Validation** (optional)
   ```javascript
   // src/validators/your.validators.js
   const yourSchema = Joi.object({
     field: Joi.string().required()
   });
   ```

### Adding Middleware

Create file in `src/middleware/` and use in routes:
```javascript
router.use(yourMiddleware);
```

---

## 📊 Database Tables Reference

The backend works with these main tables:

- **tblusers** - User authentication
- **student_info** - Student profiles
- **teacher_info** - Teacher profiles
- **admin_info** - Admin profiles
- **grade_records** - Student grades
- **student_achievements** - Academic achievements
- **grading_periods** - Grading period configuration
- **school_years** - Academic years
- **section_info** - Class sections
- **subject_info** - Subject catalog
- **subject_section_assignments** - Subject-section mappings
- **grade_submissions** - Grade submission tracking
- **reattempt_requests** - Grade resubmission requests

---

## 🛠️ Technologies Used

- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MySQL** - Database
- **JWT** - Authentication
- **Bcrypt** - Password hashing
- **Joi** - Input validation
- **Winston** - Logging
- **Helmet** - Security headers
- **CORS** - Cross-origin resource sharing
- **Morgan** - HTTP logging
- **Express Rate Limit** - Rate limiting

---

## 📝 Next Steps

1. **Setup Environment**
   - Follow QUICKSTART.md
   - Configure .env file
   - Import database schema

2. **Test Basic Features**
   - Login with test accounts
   - Test authentication
   - Test student endpoints

3. **Implement Additional Features**
   - Start with teacher grade submission
   - Add admin management features
   - Implement reattempt requests

4. **Frontend Integration**
   - Use JWT tokens for authentication
   - Make API calls from your frontend
   - Handle error responses

5. **Deployment**
   - Setup production environment
   - Configure SSL
   - Setup monitoring

---

## 🤝 Support

If you need help:
1. Check the documentation files
2. Review the code comments
3. Test endpoints with Postman
4. Check logs in `logs/` directory

---

**Project created by Claude** 🤖
**Date:** November 2025
**Version:** 1.0.0
