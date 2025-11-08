const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// Teacher routes - to be implemented
router.get('/dashboard', authorize('Teacher', 'Adviser'), (req, res) => {
  res.json({ message: 'Teacher dashboard endpoint' });
});

router.get('/subjects', authorize('Teacher', 'Adviser'), (req, res) => {
  res.json({ message: 'Teacher subjects endpoint' });
});

router.get('/sections', authorize('Teacher', 'Adviser'), (req, res) => {
  res.json({ message: 'Teacher sections endpoint' });
});

module.exports = router;
