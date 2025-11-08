const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
router.use(protect);
router.get('/', (req, res) => res.json({ success: true, message: 'Get sections - To be implemented' }));
router.post('/', authorize('Admin'), (req, res) => res.json({ success: true, message: 'Create section - To be implemented' }));
module.exports = router;
