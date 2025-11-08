const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', authorize('Admin', 'Teacher', 'Adviser'), (req, res) => {
  res.json({ message: 'Subjects endpoint' });
});

module.exports = router;
