const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', authorize('Admin', 'Adviser', 'Teacher'), (req, res) => {
  res.json({ message: 'Grades endpoint' });
});

module.exports = router;
