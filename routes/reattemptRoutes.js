const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
router.use(protect);
router.get('/', authorize('Teacher', 'Adviser', 'Admin'), (req, res) => res.json({ success: true, message: 'Get reattempt requests - To be implemented' }));
router.post('/', authorize('Teacher', 'Adviser'), (req, res) => res.json({ success: true, message: 'Create reattempt request - To be implemented' }));
module.exports = router;
