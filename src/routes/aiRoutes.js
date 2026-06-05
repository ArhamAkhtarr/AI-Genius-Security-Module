const express = require('express');
const { getFreeModel, generatePremiumModel, purgeCache } = require('../controllers/aiController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const router = express.Router();

// Apply protect middleware to all AI endpoints (must be authenticated)
router.use(protect);

// Endpoint access configuration
router.get('/free-model', restrictTo('Free_User', 'Premium_User', 'Admin'), getFreeModel);
router.post('/premium-model', restrictTo('Premium_User', 'Admin'), generatePremiumModel);
router.delete('/purge-cache', restrictTo('Admin'), purgeCache);

module.exports = router;
