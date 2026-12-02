const express = require('express');
const requireAuth = require('../middleware/authMiddleware');
const verification = require('../controllers/verificationController');

const router = express.Router();
router.use(requireAuth);
router.post('/', verification.create);
router.get('/', verification.list);
router.get('/summary', verification.summary);
router.get('/:id', verification.detail);
module.exports = router;
