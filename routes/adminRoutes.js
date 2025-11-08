const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
router.use(protect);
router.use(authorize('Admin'));
router.get('/stats', (req, res) => res.json({ success: true, message: 'Admin stats - To be implemented' }));
module.exports = router;
