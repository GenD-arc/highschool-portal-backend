const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.use(authorize('Admin'));

router.get('/dashboard', (req, res) => {
  res.json({ message: 'Admin dashboard endpoint' });
});

module.exports = router;
