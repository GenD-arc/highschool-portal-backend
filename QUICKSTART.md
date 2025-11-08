# Quick Start Guide

## ⚡ Get Up and Running in 5 Minutes

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Setup Database
```bash
# Create database
mysql -u root -p
CREATE DATABASE dbhighschoolportal;
exit;

# Import schema (using the provided SQL file)
mysql -u root -p dbhighschoolportal < your_schema_file.sql
```

### Step 3: Configure Environment
```bash
cp .env.example .env
```

Edit `.env`:
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=dbhighschoolportal
JWT_SECRET=change_this_to_a_random_secret_key
```

### Step 4: Start Server
```bash
npm run dev
```

Server runs on: `http://localhost:5000`

### Step 5: Test API

**Login as Student:**
```bash
curl -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "juansantos@gmail.com",
    "password": "password123"
  }'
```

**Response:** You'll get a token - save it!

**Get Your Profile:**
```bash
curl -X GET http://localhost:5000/api/v1/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

## 🎯 Default Test Accounts

### Student
- Email: `juansantos@gmail.com`
- Password: `password123`
- ID: `SID-001`

### Teacher
- Email: `teacher001@mseuf.edu.ph`
- Password: `password123`
- ID: `TID-001`

### Admin
- Email: `admin@mseuf.edu.ph`
- Password: `admin123`
- ID: `ADM-001`

## 📝 Common Commands

```bash
# Development
npm run dev

# Production
npm start

# View logs
tail -f logs/combined.log
tail -f logs/error.log
```

## 🔍 Health Check

Check if server is running:
```bash
curl http://localhost:5000/health
```

Expected response:
```json
{
  "status": "OK",
  "timestamp": "2025-11-08T12:00:00.000Z",
  "environment": "development"
}
```

## 📚 Next Steps

1. Read the full [README.md](README.md)
2. Check [API_DOCUMENTATION.md](API_DOCUMENTATION.md)
3. Test endpoints with Postman
4. Implement remaining features

## 🐛 Troubleshooting

**Database Connection Error:**
- Check MySQL is running: `mysql -u root -p`
- Verify credentials in `.env`
- Ensure database exists: `SHOW DATABASES;`

**Port Already in Use:**
- Change PORT in `.env` file
- Or kill process: `lsof -ti:5000 | xargs kill`

**JWT Token Invalid:**
- Token might be expired (default: 7 days)
- Login again to get new token

## 💡 Tips

- Use Postman or Thunder Client for easy API testing
- Check logs in `logs/` directory for debugging
- Enable `NODE_ENV=development` for detailed error messages
- Use environment variables for sensitive data

## 🚀 Ready to Build!

You're all set! Start building your high school portal frontend or continue developing the backend.

Happy coding! 🎉
