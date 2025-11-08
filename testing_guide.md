# High School Grading Portal Backend - Testing Guide

## Table of Contents
1. [Setup and Prerequisites](#setup-and-prerequisites)
2. [Test Data Setup](#test-data-setup)
3. [API Testing Workflows](#api-testing-workflows)
4. [Postman Collection](#postman-collection)
5. [Integration Testing Scenarios](#integration-testing-scenarios)
6. [Common Test Cases](#common-test-cases)

---

## Setup and Prerequisites

### Environment Setup
```bash
# 1. Install dependencies
npm install

# 2. Configure .env file
cp .env.example .env

# Required environment variables:
NODE_ENV=development
PORT=5000
API_VERSION=v1

DB_HOST=localhost
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DB_NAME=highschool_grading_db
DB_PORT=3306

JWT_SECRET=your_jwt_secret_here
JWT_EXPIRE=7d

CORS_ORIGIN=http://localhost:3000
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# 3. Start the server
npm start

# For development with auto-reload:
npm run dev
```

### Testing Tools
- **Postman**: For API endpoint testing
- **Jest** (optional): For automated unit/integration tests
- **Thunder Client** (VS Code): Alternative to Postman

---

## Test Data Setup

### 1. Initial Database Setup

Run these SQL commands to set up test data:

```sql
-- 1. Create School Years
INSERT INTO school_years (school_year, start_date, end_date, is_active) VALUES
('2024-2025', '2024-08-01', '2025-05-31', 1),
('2023-2024', '2023-08-01', '2024-05-31', 0);

-- 2. Create Test Users (Admin, Teachers, Students)
INSERT INTO tblusers (user_id, email, password, role, status) VALUES
('ADMIN-001', 'admin@school.com', '$2a$10$hashedpassword', 'Admin', 'active'),
('TID-001', 'teacher1@school.com', '$2a$10$hashedpassword', 'Teacher', 'active'),
('TID-002', 'adviser1@school.com', '$2a$10$hashedpassword', 'Adviser', 'active'),
('SID-001', 'student1@school.com', '$2a$10$hashedpassword', 'Student', 'active');

-- 3. Create Teacher Info
INSERT INTO teacher_info (user_id, fname, lname, email, position, employment_status) VALUES
('TID-001', 'John', 'Doe', 'teacher1@school.com', 'Subject Teacher', 'Full-time'),
('TID-002', 'Jane', 'Smith', 'adviser1@school.com', 'Adviser', 'Full-time');

-- 4. Create Sections
INSERT INTO section_info (section_name, yearlevel, school_year, adviser_id, max_capacity, current_count) VALUES
('Section A', '7', '2024-2025', 'TID-002', 50, 0),
('Section B', '11', '2024-2025', NULL, 50, 0);

-- 5. Create Subjects
INSERT INTO subject_info (sub_code, sub_name, teacher_id, yearlevel, school_year) VALUES
('MATH-7', 'Mathematics 7', 'TID-001', '7', '2024-2025'),
('ENG-7', 'English 7', 'TID-001', '7', '2024-2025'),
('GEN-MATH', 'General Mathematics', 'TID-001', '11', '2024-2025');

-- 6. Get section_id and create assignments
-- Replace <section_id_1> with actual section_id from above insert
INSERT INTO subject_section_assignments (sub_code, teacher_id, section_id, yearlevel, school_year) VALUES
('MATH-7', 'TID-001', <section_id_1>, '7', '2024-2025'),
('ENG-7', 'TID-001', <section_id_1>, '7', '2024-2025');

-- 7. Create Student Info
INSERT INTO student_info (user_id, fname, lname, email, yearlevel, section_id, section_name, status_enroll) VALUES
('SID-001', 'Student', 'One', 'student1@school.com', '7', <section_id_1>, 'Section A', 'Enrolled');
```

### 2. Generate Grading Periods

Use the API endpoint:
```
POST /api/v1/admin/grading-periods/generate
{
  "school_year": "2024-2025"
}
```

This will automatically create:
- **JHS (Grades 7-10)**: 4 Quarters per year level
- **SHS (Grades 11-12)**: 4 Periods (2 Semesters × 2 periods each)

---

## API Testing Workflows

### Workflow 1: Admin Setup (Complete System Setup)

#### Step 1: Login as Admin
```
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "admin@school.com",
  "password": "your_password"
}

Response:
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "user_id": "ADMIN-001",
      "email": "admin@school.com",
      "role": "Admin"
    }
  }
}
```

**Save the token** for subsequent requests.

#### Step 2: Create School Year
```
POST /api/v1/admin/school-years
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "school_year": "2024-2025",
  "start_date": "2024-08-01",
  "end_date": "2025-05-31",
  "is_active": true
}
```

#### Step 3: Generate Grading Periods
```
POST /api/v1/admin/grading-periods/generate
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "school_year": "2024-2025"
}

Response:
{
  "success": true,
  "data": {
    "totalGenerated": 24,  // 4 periods × 6 year levels
    "results": [...]
  }
}
```

#### Step 4: Create Sections
```
POST /api/v1/admin/sections
Authorization: Bearer YOUR_TOKEN

{
  "section_name": "Section A",
  "yearlevel": "7",
  "school_year": "2024-2025",
  "max_capacity": 50
}
```

#### Step 5: Create Subjects
```
POST /api/v1/admin/subjects
Authorization: Bearer YOUR_TOKEN

{
  "sub_code": "MATH-7",
  "sub_name": "Mathematics 7",
  "yearlevel": "7",
  "school_year": "2024-2025"
}
```

#### Step 6: Create Teachers
```
POST /api/v1/teachers
Authorization: Bearer YOUR_TOKEN

{
  "user_id": "TID-003",
  "fname": "Teacher",
  "lname": "Three",
  "email": "teacher3@school.com",
  "position": "Subject Teacher",
  "employment_status": "Full-time"
}
```

#### Step 7: Assign Teacher to Subject-Section
```
POST /api/v1/teachers/TID-003/assign
Authorization: Bearer YOUR_TOKEN

{
  "sub_code": "MATH-7",
  "section_id": 1,
  "yearlevel": "7",
  "school_year": "2024-2025"
}
```

#### Step 8: Assign Adviser to Section
```
PUT /api/v1/admin/sections/1/assign-adviser
Authorization: Bearer YOUR_TOKEN

{
  "adviser_id": "TID-002"
}
```

#### Step 9: Open Grading Period
```
PUT /api/v1/admin/grading-periods/1/open
Authorization: Bearer YOUR_TOKEN
```

---

### Workflow 2: Teacher Grade Submission

#### Step 1: Login as Teacher
```
POST /api/v1/auth/login

{
  "email": "teacher1@school.com",
  "password": "your_password"
}
```

#### Step 2: Get Teacher Dashboard
```
GET /api/v1/teachers/dashboard?school_year=2024-2025
Authorization: Bearer TEACHER_TOKEN
```

#### Step 3: Get Assigned Subjects
```
GET /api/v1/teachers/subjects?school_year=2024-2025
Authorization: Bearer TEACHER_TOKEN
```

#### Step 4: Get Students for Grading
```
GET /api/v1/grades/teacher/students?sub_code=MATH-7&section_id=1&period_id=1&school_year=2024-2025
Authorization: Bearer TEACHER_TOKEN
```

#### Step 5: Check if Can Submit
```
GET /api/v1/grades/teacher/can-submit?sub_code=MATH-7&section_id=1&period_id=1&school_year=2024-2025
Authorization: Bearer TEACHER_TOKEN
```

#### Step 6: Submit Grades
```
POST /api/v1/grades/teacher/submit
Authorization: Bearer TEACHER_TOKEN

{
  "sub_code": "MATH-7",
  "section_id": 1,
  "school_year": "2024-2025",
  "period_id": 1,
  "grades": [
    {
      "user_id": "SID-001",
      "final_grade": 95,
      "remarks": "Passed"
    },
    {
      "user_id": "SID-002",
      "final_grade": 98,
      "remarks": "Passed"
    }
  ]
}
```

#### Step 7: View Submission History
```
GET /api/v1/grades/teacher/submissions?school_year=2024-2025
Authorization: Bearer TEACHER_TOKEN
```

---

### Workflow 3: Adviser Operations

#### Step 1: Login as Adviser
```
POST /api/v1/auth/login

{
  "email": "adviser1@school.com",
  "password": "your_password"
}
```

#### Step 2: Get Section Overview
```
GET /api/v1/advisers/section?school_year=2024-2025
Authorization: Bearer ADVISER_TOKEN

Response includes:
- Section details
- Open grading periods
- Recent achievements
- Statistics
```

#### Step 3: Get All Students in Section
```
GET /api/v1/advisers/students?school_year=2024-2025
Authorization: Bearer ADVISER_TOKEN
```

#### Step 4: Get Student Profile
```
GET /api/v1/advisers/students/SID-001?school_year=2024-2025
Authorization: Bearer ADVISER_TOKEN

Response includes:
- Student info
- All grades
- Achievements
- Statistics
```

#### Step 5: Get Grades Summary
```
GET /api/v1/advisers/grades/summary?school_year=2024-2025&period_id=1
Authorization: Bearer ADVISER_TOKEN
```

#### Step 6: Get Performance Report
```
GET /api/v1/advisers/reports/performance?school_year=2024-2025&period_id=1
Authorization: Bearer ADVISER_TOKEN
```

#### Step 7: Get Students with Honors
```
GET /api/v1/advisers/honors?school_year=2024-2025&period_id=1
Authorization: Bearer ADVISER_TOKEN
```

#### Step 8: Get Section Analytics
```
GET /api/v1/advisers/analytics?school_year=2024-2025
Authorization: Bearer ADVISER_TOKEN
```

#### Step 9: Get Subject-Specific Grades
```
GET /api/v1/advisers/subjects/MATH-7/grades?school_year=2024-2025&period_id=1
Authorization: Bearer ADVISER_TOKEN
```

---

### Workflow 4: Student View Grades

#### Step 1: Login as Student
```
POST /api/v1/auth/login

{
  "email": "student1@school.com",
  "password": "your_password"
}
```

#### Step 2: View Own Grades
```
GET /api/v1/grades/student/SID-001?school_year=2024-2025
Authorization: Bearer STUDENT_TOKEN
```

---

## Postman Collection Structure

### Collection: High School Grading Portal API

#### Folder 1: Authentication
- POST Login
- POST Register (if implemented)
- GET Current User
- POST Logout

#### Folder 2: Admin - School Years
- GET All School Years
- POST Create School Year
- GET School Year by ID
- PUT Update School Year
- DELETE Delete School Year
- PUT Activate School Year
- POST Copy Structure

#### Folder 3: Admin - Sections
- GET All Sections
- POST Create Section
- GET Section by ID
- PUT Update Section
- DELETE Delete Section
- PUT Assign Adviser

#### Folder 4: Admin - Subjects
- GET All Subjects
- POST Create Subject
- POST Bulk Create Subjects
- GET Subject by Code
- PUT Update Subject
- DELETE Delete Subject

#### Folder 5: Admin - Grading Periods
- GET All Grading Periods
- POST Create Grading Period
- POST Generate Periods
- GET Period by ID
- PUT Update Period
- DELETE Delete Period
- PUT Open Period
- PUT Close Period

#### Folder 6: Admin - Dashboard & Stats
- GET Dashboard
- GET System Statistics

#### Folder 7: Teachers
- GET Dashboard
- GET Profile
- GET Assigned Subjects
- GET Assigned Sections
- GET Detailed Assignments
- GET Class Students
- GET Workload
- GET Submission Rate
- POST Assign to Subject-Section
- DELETE Remove Assignment

#### Folder 8: Advisers
- GET Section Overview
- GET Students
- GET Student Profile
- GET Grades Summary
- GET Performance Report
- GET Students with Honors
- GET Analytics
- GET Subject Grades

#### Folder 9: Grades - Teacher
- GET Teacher Assignments
- GET Students for Grading
- GET Can Submit
- POST Submit Grades
- GET Submission History

#### Folder 10: Grades - Admin
- GET All Grades
- PUT Update Grade
- DELETE Delete Grade
- POST Recalculate Achievements
- GET Statistics

#### Folder 11: Students
- GET Own Profile
- GET Own Grades
- GET Own Achievements

### Environment Variables for Postman
```json
{
  "base_url": "http://localhost:5000/api/v1",
  "admin_token": "",
  "teacher_token": "",
  "adviser_token": "",
  "student_token": ""
}
```

---

## Integration Testing Scenarios

### Scenario 1: Complete Grading Cycle

**Goal**: Test entire flow from setup to grade submission and achievement calculation

1. **Setup Phase** (Admin)
   - Create school year
   - Generate grading periods
   - Create sections
   - Create subjects
   - Create teachers
   - Assign teachers
   - Assign advisers
   - Open grading period

2. **Enrollment Phase** (Admin)
   - Create students
   - Assign to sections

3. **Teaching Phase** (Teacher)
   - View assignments
   - Check submission permissions
   - Get student list
   - Submit grades for all students

4. **Achievement Phase** (System)
   - Auto-calculate achievements
   - Verify honors assignment

5. **Adviser Review** (Adviser)
   - View section performance
   - Check students with honors
   - Generate reports

6. **Student View** (Student)
   - View own grades
   - View achievements

### Scenario 2: Multi-Period Grading

**Goal**: Test grade submission across multiple quarters/semesters

1. Open Q1 grading period
2. Submit grades for Q1
3. Calculate Q1 achievements
4. Close Q1
5. Open Q2 grading period
6. Submit grades for Q2
7. Calculate Q2 achievements
8. Compare Q1 vs Q2 performance

### Scenario 3: Grade Corrections

**Goal**: Test grade editing and re-submission

1. Teacher submits grades
2. Period is initially open (can_edit = true)
3. Teacher realizes mistake, re-submits
4. Admin closes period (can_edit = false)
5. Teacher tries to edit (should fail)
6. Admin manually corrects grade
7. Admin recalculates achievements

### Scenario 4: Section Management

**Goal**: Test section operations

1. Create section without adviser
2. Add students to section
3. Assign subjects to section
4. Assign adviser
5. Verify capacity limits
6. Generate section reports

### Scenario 5: Teacher Workload

**Goal**: Test teacher assignment and workload tracking

1. Assign teacher to multiple subject-sections
2. View teacher dashboard
3. Check workload summary
4. Track submission completion rate
5. Identify pending submissions

---

## Common Test Cases

### Authentication Tests
```
1. Valid login - expect 200 + token
2. Invalid credentials - expect 401
3. Access protected route without token - expect 401
4. Access protected route with expired token - expect 401
5. Access route with wrong role - expect 403
```

### Grade Submission Tests
```
1. Submit grades for open period - expect 200
2. Submit grades for closed period - expect 400
3. Submit grades without assignment - expect 403
4. Submit invalid grade (> 100) - expect 400
5. Re-submit grades (edit mode) - expect 200
6. Submit after period locked - expect 400
```

### Achievement Calculation Tests
```
1. Calculate with average >= 98 - expect "With Highest Honors"
2. Calculate with average >= 95 - expect "With High Honors"
3. Calculate with average >= 90 - expect "With Honors"
4. Calculate with average < 90 - expect "----"
5. Calculate with incomplete grades - expect partial calculation
```

### Validation Tests
```
1. Create school year with invalid format - expect 400
2. Create subject with invalid code - expect 400
3. Assign to non-existent section - expect 404
4. Exceed section capacity - expect 400
5. Duplicate assignments - expect 409
```

### Permission Tests
```
1. Student access teacher routes - expect 403
2. Teacher access admin routes - expect 403
3. Teacher access other teacher's assignments - expect 403
4. Adviser access other section's data - expect 403
5. Student access other student's grades - expect 403
```

---

## Performance Testing

### Load Test Scenarios
```
1. Concurrent grade submissions (10 teachers × 5 sections)
2. Mass student enrollment (500 students)
3. Bulk subject creation (100 subjects)
4. Report generation under load
```

### Response Time Benchmarks
```
- Login: < 500ms
- Dashboard queries: < 1s
- Grade submission: < 2s
- Report generation: < 3s
- Bulk operations: < 5s
```

---

## Debugging Tips

### Common Issues

1. **401 Unauthorized**
   - Check if token is included in Authorization header
   - Verify token hasn't expired
   - Ensure format: "Bearer YOUR_TOKEN"

2. **403 Forbidden**
   - Verify user role matches route requirements
   - Check if user has necessary assignments

3. **404 Not Found**
   - Verify IDs exist in database
   - Check year level format (string, not number)
   - Ensure school_year format is correct

4. **400 Bad Request**
   - Review validation errors in response
   - Check required fields
   - Verify data types

5. **500 Internal Server Error**
   - Check server logs
   - Verify database connections
   - Review foreign key constraints

### Logging
```javascript
// Enable detailed logging in development
logger.info('Request details', {
  method: req.method,
  path: req.path,
  body: req.body,
  user: req.user
});
```

---

## Automated Testing Setup (Optional)

### Jest Configuration

```javascript
// tests/integration/grades.test.js
const request = require('supertest');
const app = require('../../index');

describe('Grade Submission', () => {
  let teacherToken;
  
  beforeAll(async () => {
    // Login and get token
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'teacher1@school.com',
        password: 'test123'
      });
    
    teacherToken = response.body.data.token;
  });
  
  test('Should submit grades successfully', async () => {
    const response = await request(app)
      .post('/api/v1/grades/teacher/submit')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        sub_code: 'MATH-7',
        section_id: 1,
        school_year: '2024-2025',
        period_id: 1,
        grades: [
          { user_id: 'SID-001', final_grade: 95, remarks: 'Passed' }
        ]
      });
    
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });
});
```

---

## Success Criteria

Your system is ready for production when:

✅ All authentication flows work correctly
✅ All CRUD operations complete successfully
✅ Grade submission and locking work as expected
✅ Achievement calculation is accurate
✅ Role-based access control is enforced
✅ All validation rules are applied
✅ Error handling is comprehensive
✅ API response times meet benchmarks
✅ No security vulnerabilities detected
✅ All edge cases are handled

---

## Next Steps

1. Complete all Workflow tests
2. Create Postman collection
3. Document any bugs found
4. Set up automated testing
5. Perform security audit
6. Load test with realistic data
7. Deploy to staging environment
8. Conduct user acceptance testing

---

## Support

For issues or questions:
- Check server logs: `logs/error.log`
- Review API documentation
- Check database constraints
- Verify environment variables