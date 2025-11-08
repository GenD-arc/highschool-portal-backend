const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', authorize('Admin', 'Adviser'), (req, res) => {
  res.json({ message: 'Sections endpoint' });
});

module.exports = router;
