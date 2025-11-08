const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
router.use(protect);
router.get('/', (req, res) => res.json({ success: true, message: 'Get grading periods - To be implemented' }));
router.post('/', authorize('Admin'), (req, res) => res.json({ success: true, message: 'Create grading period - To be implemented' }));
module.exports = router;
