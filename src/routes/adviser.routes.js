const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.use(authorize('Adviser', 'Admin'));

router.get('/section', (req, res) => {
  res.json({ message: 'Adviser section endpoint' });
});

module.exports = router;
