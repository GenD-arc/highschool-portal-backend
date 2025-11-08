const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', authorize('Admin'), (req, res) => {
  res.json({ success: true, message: 'Get all teachers - To be implemented' });
});

router.get('/:userId', (req, res) => {
  res.json({ success: true, message: 'Get teacher - To be implemented' });
});

router.post('/', authorize('Admin'), (req, res) => {
  res.json({ success: true, message: 'Create teacher - To be implemented' });
});

module.exports = router;
