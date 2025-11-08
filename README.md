# High School Portal Backend API

A comprehensive RESTful API for managing high school operations including student records, grades, teachers, sections, subjects, and academic achievements.

## 🚀 Features

- **User Authentication & Authorization**
  - JWT-based authentication
  - Role-based access control (Student, Teacher, Adviser, Admin)
  - Secure password hashing with bcrypt

- **Student Management**
  - Student profiles and enrollment tracking
  - Grade viewing and academic history
  - Achievement and honors tracking
  - Subject and schedule management

- **Teacher Management**
  - Teacher profiles
  - Subject assignments
  - Grade submission workflow
  - Reattempt requests

- **Academic Management**
  - School year management
  - Grading periods configuration
  - Section management
  - Subject catalog

- **Security Features**
  - Helmet.js for HTTP security headers
  - CORS configuration
  - Rate limiting
  - Input validation with Joi
  - SQL injection prevention

- **Logging & Monitoring**
  - Winston logger for application logging
  - Morgan for HTTP request logging
  - Error tracking and reporting

## 📋 Prerequisites

- Node.js (v14 or higher)
- MySQL (v5.7 or higher)
- npm or yarn

## 🛠️ Installation

1. **Clone the repository**
```bash
git clone <your-repository-url>
cd highschool-portal-backend
```

2. **Install dependencies**
```bash
npm install
```

3. **Setup Database**
   - Create a MySQL database named `dbhighschoolportal`
   - Import the provided SQL schema file
   - Update database credentials in `.env` file

4. **Configure Environment Variables**
```bash
cp .env.example .env
```

Edit `.env` file with your configuration:
```env
# Server Configuration
NODE_ENV=development
PORT=5000
API_VERSION=v1

# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=dbhighschoolportal

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRE=7d

# CORS Configuration
CORS_ORIGIN=http://localhost:3000
```

5. **Start the server**

Development mode:
```bash
npm run dev
```

Production mode:
```bash
npm start
```

The server will start on `http://localhost:5000` (or your specified PORT)

## 📁 Project Structure

```
highschool-portal-backend/
├── src/
│   ├── config/
│   │   └── database.js          # Database configuration
│   ├── controllers/
│   │   ├── auth.controller.js   # Authentication logic
│   │   └── student.controller.js # Student operations
│   ├── middleware/
│   │   ├── auth.js              # JWT verification
│   │   ├── errorHandler.js      # Error handling
│   │   ├── notFound.js          # 404 handler
│   │   └── validation.js        # Input validation
│   ├── models/
│   │   ├── User.model.js        # User database queries
│   │   └── Student.model.js     # Student database queries
│   ├── routes/
│   │   ├── auth.routes.js       # Authentication routes
│   │   ├── student.routes.js    # Student routes
│   │   ├── teacher.routes.js    # Teacher routes
│   │   ├── admin.routes.js      # Admin routes
│   │   └── ...
│   ├── utils/
│   │   ├── AppError.js          # Custom error class
│   │   ├── ResponseHandler.js   # Response formatting
│   │   └── logger.js            # Winston logger
│   └── validators/
│       └── auth.validators.js   # Joi validation schemas
├── logs/                        # Application logs
├── .env.example                 # Environment variables template
├── .gitignore
├── package.json
├── server.js                    # Application entry point
└── README.md
```

## 🔐 API Authentication

Most endpoints require authentication. Include the JWT token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

## 📚 API Endpoints

### Authentication

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| POST | `/api/v1/auth/login` | User login | Public |
| GET | `/api/v1/auth/me` | Get current user profile | Private |
| POST | `/api/v1/auth/logout` | User logout | Private |
| PUT | `/api/v1/auth/change-password` | Change password | Private |
| PUT | `/api/v1/auth/profile` | Update profile | Private |

### Students

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| GET | `/api/v1/students/dashboard` | Get student dashboard | Student |
| GET | `/api/v1/students/grades` | Get student grades | Student |
| GET | `/api/v1/students/achievements` | Get achievements | Student |
| GET | `/api/v1/students/subjects` | Get enrolled subjects | Student |
| GET | `/api/v1/students/schedule` | Get class schedule | Student |
| GET | `/api/v1/students` | Get all students | Admin/Adviser |
| GET | `/api/v1/students/:id` | Get student by ID | Admin/Adviser |
| GET | `/api/v1/students/section/:sectionId` | Get students by section | Admin/Adviser/Teacher |

### Teachers

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| GET | `/api/v1/teachers/dashboard` | Get teacher dashboard | Teacher/Adviser |
| GET | `/api/v1/teachers/subjects` | Get assigned subjects | Teacher/Adviser |
| GET | `/api/v1/teachers/sections` | Get assigned sections | Teacher/Adviser |

*Additional endpoints to be implemented*

## 🔧 API Usage Examples

### Login
```bash
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "student001@mseuf.edu.ph",
  "password": "password123"
}

Response:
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
      "lname": "Santos"
    }
  }
}
```

### Get Student Grades
```bash
GET /api/v1/students/grades?school_year=2024-2025&period_id=1
Authorization: Bearer <token>

Response:
{
  "success": true,
  "message": "Grades retrieved successfully",
  "data": [
    {
      "grade_id": 1,
      "sub_code": "MATH7",
      "sub_name": "Mathematics 7",
      "final_grade": 95.00,
      "remarks": "Passed",
      "grading_period": "1st Quarter",
      "teacher_fname": "Maria",
      "teacher_lname": "Reyes"
    }
  ]
}
```

### Get Current User Profile
```bash
GET /api/v1/auth/me
Authorization: Bearer <token>

Response:
{
  "success": true,
  "message": "Profile retrieved successfully",
  "data": {
    "user_id": "SID-001",
    "email": "student001@mseuf.edu.ph",
    "role": "Student",
    "fname": "Juan",
    "lname": "Santos",
    "yearlevel": "7",
    "section_name": "IRIS",
    "strand": null,
    "position": "JHS"
  }
}
```

## 🎯 Testing Default Accounts

### Admin Account
- Email: `admin@mseuf.edu.ph`
- Password: `admin123` (default from SQL dump)
- User ID: `ADM-001`

### Student Account
- Email: `juansantos@gmail.com`
- Password: `password123` (default from SQL dump)
- User ID: `SID-001`

### Teacher Account
- Email: `teacher001@mseuf.edu.ph`
- Password: `password123` (default from SQL dump)
- User ID: `TID-001`

**⚠️ IMPORTANT: Change these passwords in production!**

## 🛡️ Security Best Practices

1. **Change Default Passwords**
   - Update all default passwords in production
   - Use strong, unique passwords

2. **Environment Variables**
   - Never commit `.env` file
   - Use strong JWT secrets
   - Rotate secrets regularly

3. **Database Security**
   - Use least privilege principle for database users
   - Regular backups
   - Keep database updated

4. **HTTPS**
   - Always use HTTPS in production
   - Configure SSL certificates

5. **Rate Limiting**
   - Adjust rate limits based on your needs
   - Monitor for abuse

## 📊 Database Schema

The backend uses the following main tables:

- `tblusers` - User authentication and roles
- `student_info` - Student profiles
- `teacher_info` - Teacher profiles
- `admin_info` - Admin profiles
- `grade_records` - Student grades
- `student_achievements` - Academic achievements
- `grading_periods` - Grading period configuration
- `school_years` - Academic years
- `section_info` - Class sections
- `subject_info` - Subject catalog
- `subject_section_assignments` - Subject-section mappings
- `grade_submissions` - Grade submission tracking
- `reattempt_requests` - Grade resubmission requests

## 🐛 Error Handling

The API uses consistent error responses:

```json
{
  "success": false,
  "message": "Error message here",
  "errors": [
    {
      "field": "email",
      "message": "Email is required"
    }
  ]
}
```

Common HTTP status codes:
- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `500` - Internal Server Error

## 📝 Logging

Logs are stored in the `logs/` directory:
- `combined.log` - All logs
- `error.log` - Error logs only

## 🚀 Deployment

### Environment Setup
```bash
NODE_ENV=production
```

### PM2 (Recommended)
```bash
npm install -g pm2
pm2 start server.js --name highschool-portal-api
pm2 startup
pm2 save
```

### Docker (Optional)
```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## 📄 License

MIT License

## 👥 Support

For support, email support@mseuf.edu.ph or open an issue in the repository.

## 🗺️ Roadmap

### Completed ✅
- User authentication and authorization
- Student grade viewing
- Basic student operations
- Logging and error handling

### In Progress 🚧
- Teacher grade submission
- Admin management features
- Reattempt request workflow
- Achievement calculation

### Planned 📋
- Email notifications
- File upload for student documents
- Advanced reporting
- Mobile app API endpoints
- Real-time notifications with WebSockets
- Analytics dashboard
- Backup and restore features

---

**Built with ❤️ for MSEUF High School Portal**
