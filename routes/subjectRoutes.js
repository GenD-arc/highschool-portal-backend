const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
router.use(protect);
router.get('/', (req, res) => res.json({ success: true, message: 'Get subjects - To be implemented' }));
router.post('/', authorize('Admin'), (req, res) => res.json({ success: true, message: 'Create subject - To be implemented' }));
module.exports = router;
