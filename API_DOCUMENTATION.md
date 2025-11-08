# API Documentation - High School Portal Backend

## Base URL
```
Development: http://localhost:5000/api/v1
Production: https://your-domain.com/api/v1
```

## Authentication

All protected routes require a Bearer token in the Authorization header:
```
Authorization: Bearer <jwt_token>
```

---

## 🔐 Authentication Endpoints

### 1. Login
**POST** `/auth/login`

Authenticates a user and returns a JWT token.

**Request Body:**
```json
{
  "email": "student001@mseuf.edu.ph",
  "password": "password123"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "user_id": "SID-001",
      "email": "student001@mseuf.edu.ph",
      "role": "Student",
      "fname": "Juan",
      "lname": "Santos",
      "mname": "Dela Cruz"
    }
  }
}
```

**Error Responses:**
- `401` - Invalid credentials
- `401` - Account inactive

---

### 2. Get Current User Profile
**GET** `/auth/me`

Returns the authenticated user's profile information.

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Profile retrieved successfully",
  "data": {
    "user_id": "SID-001",
    "email": "student001@mseuf.edu.ph",
    "role": "Student",
    "status": "active",
    "fname": "Juan",
    "lname": "Santos",
    "mname": "Dela Cruz",
    "gender": "Male",
    "date_of_birth": "2010-05-15",
    "yearlevel": "8",
    "section_name": "ROSE",
    "section_id": 2,
    "position": "JHS",
    "status_enroll": "Enrolled"
  }
}
```

---

### 3. Change Password
**PUT** `/auth/change-password`

Changes the authenticated user's password.

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "currentPassword": "password123",
  "newPassword": "newPassword456",
  "confirmPassword": "newPassword456"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Password changed successfully",
  "data": null
}
```

**Error Responses:**
- `400` - Current password is incorrect
- `400` - Passwords do not match

---

### 4. Update Profile
**PUT** `/auth/profile`

Updates the authenticated user's profile information.

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "fname": "Juan",
  "lname": "Santos",
  "mname": "Dela Cruz",
  "email": "newemail@mseuf.edu.ph"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Profile updated successfully",
  "data": {
    // Updated profile data
  }
}
```

---

### 5. Logout
**POST** `/auth/logout`

Logs out the current user (client should delete the token).

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Logout successful",
  "data": null
}
```

---

## 👨‍🎓 Student Endpoints

### 1. Get Student Dashboard
**GET** `/students/dashboard`

Returns student dashboard with profile, subjects, and achievements.

**Access:** Student only

**Headers:**
```
Authorization: Bearer <student_token>
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Dashboard data retrieved successfully",
  "data": {
    "student": {
      "user_id": "SID-001",
      "fname": "Juan",
      "lname": "Santos",
      "yearlevel": "8",
      "section_name": "ROSE"
    },
    "subjects": [
      {
        "sub_code": "MATH8",
        "sub_name": "Mathematics 8",
        "teacher_fname": "Maria",
        "teacher_lname": "Reyes"
      }
    ],
    "achievements": [
      {
        "achievement_id": 1,
        "school_year": "2024-2025",
        "grading_period": "1st Quarter",
        "average": 95.50,
        "achievement": "With High Honors"
      }
    ]
  }
}
```

---

### 2. Get Student Grades
**GET** `/students/grades`

Returns student grades for a specific school year and optionally a grading period.

**Access:** Student only

**Query Parameters:**
- `school_year` (required): e.g., "2024-2025"
- `period_id` (optional): Specific grading period

**Example:**
```
GET /students/grades?school_year=2024-2025&period_id=1
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Grades retrieved successfully",
  "data": [
    {
      "grade_id": 1,
      "sub_code": "MATH8",
      "sub_name": "Mathematics 8",
      "final_grade": 95.00,
      "remarks": "Passed",
      "grading_period": "1st Quarter",
      "yearlevel": "8",
      "school_year": "2024-2025",
      "teacher_fname": "Maria",
      "teacher_lname": "Reyes"
    },
    {
      "grade_id": 2,
      "sub_code": "ENG8",
      "sub_name": "English 8",
      "final_grade": 93.00,
      "remarks": "Passed",
      "grading_period": "1st Quarter",
      "yearlevel": "8",
      "school_year": "2024-2025",
      "teacher_fname": "Rosa",
      "teacher_lname": "Martinez"
    }
  ]
}
```

---

### 3. Get Student Achievements
**GET** `/students/achievements`

Returns student achievements/honors.

**Access:** Student only

**Query Parameters:**
- `school_year` (optional): Filter by school year

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Achievements retrieved successfully",
  "data": [
    {
      "achievement_id": 1,
      "school_year": "2023-2024",
      "yearlevel": "7",
      "grading_period": "1st Quarter",
      "average": 95.00,
      "achievement": "With High Honors",
      "total_subjects": 9,
      "graded_subjects": 9
    }
  ]
}
```

---

### 4. Get Student Subjects
**GET** `/students/subjects`

Returns currently enrolled subjects.

**Access:** Student only

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Subjects retrieved successfully",
  "data": [
    {
      "sub_code": "MATH8",
      "sub_name": "Mathematics 8",
      "yearlevel": "8",
      "school_year": "2024-2025",
      "teacher_fname": "Maria",
      "teacher_lname": "Reyes",
      "teacher_id": "TID-002"
    }
  ]
}
```

---

### 5. Get Student Schedule
**GET** `/students/schedule`

Returns student's class schedule.

**Access:** Student only

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Schedule retrieved successfully",
  "data": [
    {
      "sub_code": "MATH8",
      "sub_name": "Mathematics 8",
      "section_name": "ROSE",
      "yearlevel": "8",
      "teacher_fname": "Maria",
      "teacher_lname": "Reyes"
    }
  ]
}
```

---

### 6. Get All Students (Admin/Adviser)
**GET** `/students`

Returns paginated list of all students with filters.

**Access:** Admin, Adviser

**Query Parameters:**
- `page` (default: 1): Page number
- `limit` (default: 20): Items per page
- `yearlevel`: Filter by year level (7, 8, 9, 10, 11, 12)
- `section_id`: Filter by section
- `position`: Filter by position (JHS, SHS)
- `status_enroll`: Filter by enrollment status
- `search`: Search by name, email, or ID

**Example:**
```
GET /students?page=1&limit=20&yearlevel=8&search=Juan
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Students retrieved successfully",
  "data": [
    {
      "user_id": "SID-001",
      "fname": "Juan",
      "lname": "Santos",
      "mname": "Dela Cruz",
      "email": "student001@mseuf.edu.ph",
      "gender": "Male",
      "yearlevel": "8",
      "section_name": "ROSE",
      "section_id": 2,
      "position": "JHS",
      "status_enroll": "Enrolled"
    }
  ],
  "pagination": {
    "currentPage": 1,
    "pageSize": 20,
    "totalItems": 5,
    "totalPages": 1
  }
}
```

---

### 7. Get Student by ID (Admin/Adviser)
**GET** `/students/:id`

Returns detailed information for a specific student.

**Access:** Admin, Adviser

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Student retrieved successfully",
  "data": {
    "user_id": "SID-001",
    "fname": "Juan",
    "lname": "Santos",
    "mname": "Dela Cruz",
    "email": "student001@mseuf.edu.ph",
    "gender": "Male",
    "date_of_birth": "2010-05-15",
    "yearlevel": "8",
    "section_name": "ROSE",
    "section_id": 2,
    "position": "JHS",
    "status_enroll": "Enrolled"
  }
}
```

---

### 8. Get Students by Section
**GET** `/students/section/:sectionId`

Returns all enrolled students in a specific section.

**Access:** Admin, Adviser, Teacher

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Students retrieved successfully",
  "data": [
    {
      "user_id": "SID-001",
      "fname": "Juan",
      "lname": "Santos",
      "mname": "Dela Cruz",
      "email": "student001@mseuf.edu.ph",
      "gender": "Male",
      "yearlevel": "8",
      "section_name": "ROSE",
      "status_enroll": "Enrolled"
    }
  ]
}
```

---

## 🎓 Teacher Endpoints

*To be implemented in full*

### 1. Get Teacher Dashboard
**GET** `/teachers/dashboard`

**Access:** Teacher, Adviser

---

### 2. Get Assigned Subjects
**GET** `/teachers/subjects`

**Access:** Teacher, Adviser

---

### 3. Get Assigned Sections
**GET** `/teachers/sections`

**Access:** Teacher, Adviser

---

## 📊 Admin Endpoints

*To be implemented*

---

## Error Response Format

All error responses follow this format:

```json
{
  "success": false,
  "message": "Error message here",
  "errors": [
    {
      "field": "fieldName",
      "message": "Specific error message"
    }
  ]
}
```

### Common Error Codes

- `400` Bad Request - Invalid input data
- `401` Unauthorized - Missing or invalid token
- `403` Forbidden - Insufficient permissions
- `404` Not Found - Resource not found
- `409` Conflict - Duplicate entry
- `500` Internal Server Error - Server error

---

## Rate Limiting

API requests are limited to:
- 100 requests per 15 minutes per IP address

When rate limit is exceeded:
```json
{
  "success": false,
  "message": "Too many requests from this IP, please try again later."
}
```

---

## Data Validation

All inputs are validated using Joi schemas. Validation errors return:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "email",
      "message": "Please provide a valid email address"
    },
    {
      "field": "password",
      "message": "Password must be at least 6 characters"
    }
  ]
}
```

---

## Pagination

Endpoints that return lists support pagination:

**Query Parameters:**
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 20, max: 100)

**Response includes:**
```json
{
  "pagination": {
    "currentPage": 1,
    "pageSize": 20,
    "totalItems": 150,
    "totalPages": 8
  }
}
```

---

## Testing with cURL

### Login Example
```bash
curl -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student001@mseuf.edu.ph","password":"password123"}'
```

### Get Profile Example
```bash
curl -X GET http://localhost:5000/api/v1/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### Get Grades Example
```bash
curl -X GET "http://localhost:5000/api/v1/students/grades?school_year=2024-2025" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

---

## Postman Collection

Import this collection into Postman for easy API testing:

1. Create a new Postman environment
2. Add variable: `base_url` = `http://localhost:5000/api/v1`
3. Add variable: `token` = `<will be set after login>`
4. Import the endpoints as described above

---

**Last Updated:** November 2025
