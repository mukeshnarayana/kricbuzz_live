const express = require('express');
const { requireAuth } = require('../middlewares/auth');
const { createPrediction, getMatchLeaderboard } = require('../Controllers/predictions');

const router = express.Router();

router.post('/:id/predictions', requireAuth, createPrediction);
router.get('/:id/leaderboard', getMatchLeaderboard);

module.exports = router;
