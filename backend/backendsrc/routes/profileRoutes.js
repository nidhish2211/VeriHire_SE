const express = require('express');
const requireAuth = require('../middleware/authMiddleware');
const { update } = require('../controllers/profileController');

const router = express.Router();
router.patch('/', requireAuth, update);
module.exports = router;
