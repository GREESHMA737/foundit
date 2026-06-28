const express = require('express');
const router = express.Router();
const claimController = require('../controllers/claimController');
const { authMiddleware } = require('../middleware/auth');

// All claim endpoints require authentication
router.get('/my', authMiddleware, claimController.getMyClaims);
router.post('/', authMiddleware, claimController.createClaim);
router.put('/:id', authMiddleware, claimController.updateClaimStatus);

module.exports = router;
