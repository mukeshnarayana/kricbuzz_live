const Match = require('../models/matches');
const Prediction = require('../models/predictions');
const { getLeaderboard } = require('../services/scoring');

const VALID_BUCKETS = ['0-5', '6-10', '11+'];

const createPrediction = async (req, res) => {
  try {
    const matchId = req.params.id;
    const { innings, over, bucket } = req.body;

    if (!Number.isInteger(innings) || !Number.isInteger(over) || !VALID_BUCKETS.includes(bucket)) {
      return res.status(400).json({
        error: 'Valid integer innings, over, and bucket ("0-5", "6-10", or "11+") are required',
      });
    }

    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    // Locking rule: can only predict for a FUTURE over (currentOver is 0-based)
    const activeOver = match.currentOver + 1;
    if (innings < match.innings || (innings === match.innings && over <= activeOver)) {
      return res.status(409).json({
        error: `Predictions for innings ${innings}, over ${over} are locked`,
      });
    }

    const prediction = await Prediction.create({
      matchId,
      userId: req.user._id,
      userName: req.user.name,
      innings,
      over,
      bucket,
    });

    return res.status(201).json({ prediction });
  } catch (err) {
    // MongoDB duplicate key error = fan already predicted this over
    if (err.code === 11000) {
      return res.status(409).json({ error: 'You have already submitted a prediction for this over' });
    }
    console.error('Prediction error:', err);
    return res.status(500).json({ error: 'Failed to save prediction' });
  }
};

const getMatchLeaderboard = async (req, res) => {
  try {
    const leaderboard = await getLeaderboard(req.params.id);
    return res.json({ leaderboard });
  } catch (err) {
    console.error('Leaderboard error:', err);
    return res.status(500).json({ error: 'Failed to load leaderboard' });
  }
};

module.exports = { createPrediction, getMatchLeaderboard };
