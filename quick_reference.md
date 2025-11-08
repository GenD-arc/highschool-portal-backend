# High School Grading Portal - Quick Reference Card

## 🔐 Authentication

```bash
# Login
POST /api/v1/auth/login
{ "email": "user@school.com", "password": "pass" }

# Use returned token in all requests:
Authorization: Bearer YOUR_JWT_TOKEN
```

---

## 👨‍💼 Admin Quick Commands

### Setup New School Year (5 steps)
```bash
# 1. Create Year
POST /admin/school-years
{ "school_year": "2024-2025", "start_date": "2024-08-01", "end_date": "2025-05-31", "is_active": true }

# 2. Generate Periods (auto-creates 24 periods)
POST /admin/grading-periods/generate
{ "school_year": "2024-2025" }

# 3. Create Section
POST /admin/sections
{ "section_name": "7-A", "yearlevel": "7", "school_year": "2024-2025", "max_capacity": 50 }

# 4. Create Subject
POST /admin/subjects
{ "sub_code": "MATH-7", "sub_name": "Math 7", "yearlevel": "7", "school_year": "2024-2025" }

# 5. Assign Teacher
POST /teachers/TID-001/assign
{ "sub_code": "MATH-7", "section_id": 1, "yearlevel": "7", "school_year": "2024-2025" }
```

### Open/Close Grading Period
```bash
# Open
PUT /admin/grading-periods/1/open

# Close (locks all grades)
PUT /admin/grading-periods/1/close
```

---

## 👨‍🏫 Teacher Quick Commands

### View Dashboard
```bash
GET /teachers/dashboard?school_year=2024-2025
```

### Submit Grades
```bash
POST /grades/teacher/submit
{
  "sub_code": "MATH-7",
  "section_id": 1,
  "school_year": "2024-2025",
  "period_id": 1,
  "grades": [
    { "user_id": "SID-001", "final_grade": 95, "remarks": "Passed" },
    { "user_id": "SID-002", "final_grade": 88, "remarks": "Passed" }
  ]
}
```

### Check Submission Status
```bash
GET /grades/teacher/can-submit?sub_code=MATH-7&section_id=1&period_id=1&school_year=2024-2025
```

---

## 👨‍🎓 Adviser Quick Commands

### View Section Overview
```bash
GET /advisers/section?school_year=2024-2025
```

### Get All Students with Grades
```bash
GET /advisers/students?school_year=2024-2025
```

### Performance Report
```bash
GET /advisers/reports/performance?school_year=2024-2025&period_id=1
```

### Students with Honors
```bash
GET /advisers/honors?school_year=2024-2025&period_id=1
```

### Section Analytics
```bash
GET /advisers/analytics?school_year=2024-2025
```

---

## 🎓 Student Quick Commands

### View My Grades
```bash
GET /students/grades?school_year=2024-2025
```

### View My Achievements
```bash
GET /students/achievements?school_year=2024-2025
```

---

## 📊 Common Queries

### Get Dashboard Stats
```bash
# Admin Dashboard
GET /admin/dashboard

# Teacher Dashboard
GET /teachers/dashboard?school_year=2024-2025
```

### Get All Sections
```bash
GET /admin/sections?school_year=2024-2025&yearlevel=7
```

### Get All Subjects
```bash
GET /admin/subjects?school_year=2024-2025&yearlevel=7
```

### Get Open Grading Periods
```bash
GET /admin/grading-periods?is_open=true&school_year=2024-2025
```

---

## 🎯 Achievement Thresholds

| Average | Achievement |
|---------|-------------|
| ≥ 98 | With Highest Honors |
| 95-97 | With High Honors |
| 90-94 | With Honors |
| < 90 | ---- |

---

## 📝 Grading Periods

### JHS (Grades 7-10)
- **4 Quarters per year**
- Q1: Aug-Oct
- Q2: Oct-Dec
- Q3: Jan-Mar
- Q4: Mar-May

### SHS (Grades 11-12)
- **2 Semesters, 4 Periods**
- 1st Sem - Prelim: Aug-Sep
- 1st Sem - Finals: Oct-Nov
- 2nd Sem - Prelim: Jan-Feb
- 2nd Sem - Finals: Mar-May

---

## 🔍 Common Filters

### Pagination
```
?page=1&limit=20
```

### School Year
```
?school_year=2024-2025
```

### Year Level
```
?yearlevel=7
```

### Period
```
?period_id=1
```

### Search
```
?search=John
```

---

## ⚠️ Important Notes

1. **Year Level**: Always string ("7"), not number (7)
2. **School Year**: Format "YYYY-YYYY" (e.g., "2024-2025")
3. **Token**: Include in all protected routes
4. **Dates**: ISO format YYYY-MM-DD
5. **Roles**: Admin, Teacher, Adviser, Student
6. **Passing Grade**: ≥ 75

---

## 🚨 Quick Troubleshooting

| Error Code | Meaning | Solution |
|------------|---------|----------|
| 401 | Unauthorized | Check token |
| 403 | Forbidden | Check role permissions |
| 404 | Not Found | Verify ID exists |
| 400 | Bad Request | Check validation |
| 409 | Conflict | Duplicate entry |

---

## 📞 Quick Links

- **Health Check**: `GET /health`
- **API Info**: `GET /api/v1`
- **Base URL**: `http://localhost:5000/api/v1`

---

## 💡 Pro Tips

1. **Save tokens**: Store in environment variables
2. **Use dashboard**: Check stats before queries
3. **Bulk operations**: Use `/bulk` endpoints when available
4. **Copy structure**: Use copy endpoint for new school years
5. **Generate periods**: Don't create manually, use generate
6. **Check permissions**: Use `can-submit` before submitting
7. **Lock periods**: Always close when grading complete
8. **Recalculate**: Use recalculate endpoint after manual edits

---

## 🎪 Complete Workflow Example

```bash
# 1. Admin Setup (Once per school year)
POST /auth/login                          # Login as admin
POST /admin/school-years                  # Create school year
POST /admin/grading-periods/generate      # Generate periods
POST /admin/sections                      # Create sections
POST /admin/subjects/bulk                 # Bulk create subjects
POST /teachers/TID-001/assign             # Assign teachers
PUT /admin/sections/1/assign-adviser      # Assign advisers
PUT /admin/grading-periods/1/open         # Open Q1

# 2. Teacher Activities (Every quarter)
POST /auth/login                          # Login as teacher
GET /teachers/dashboard                   # Check assignments
GET /grades/teacher/students              # Get student list
POST /grades/teacher/submit               # Submit grades

# 3. Adviser Activities (After grades submitted)
POST /auth/login                          # Login as adviser
GET /advisers/section                     # View section
GET /advisers/reports/performance         # Generate report
GET /advisers/honors                      # Check honors

# 4. Admin Finalization (End of quarter)
PUT /admin/grading-periods/1/close        # Close & lock period
GET /admin/dashboard                      # Review completion
PUT /admin/grading-periods/2/open         # Open Q2

# 5. Student View (Anytime after submission)
POST /auth/login                          # Login as student
GET /students/grades                      # View grades
GET /students/achievements                # View honors
```

---

*Keep this card handy for quick reference!*
*Last Updated: November 2024*