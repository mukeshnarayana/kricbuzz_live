const Ball = require('../models/ball');
const Prediction = require('../models/predictions');

const BUCKETS = ['0-5', '6-10', '11+'];

const getBucket = (runs) => {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
};

const getPoints = (predictedBucket, actualBucket) => {
  const diff = Math.abs(BUCKETS.indexOf(predictedBucket) - BUCKETS.indexOf(actualBucket));
  if (diff === 0) return 10; // exact match
  if (diff === 1) return 3;  // adjacent bucket
  return 0;
};

// Score all pending predictions for a completed over
const scoreCompletedOver = async (matchId, innings, over, broadcastToMatch) => {
  const overBalls = await Ball.find({ matchId, innings, over });
  if (overBalls.length === 0) return;

  const totalRunsInOver = overBalls.reduce((sum, b) => sum + b.runs, 0);
  const actualBucket = getBucket(totalRunsInOver);

  const pending = await Prediction.find({
    matchId,
    innings,
    over,
    pointsAwarded: null,
  });

  if (pending.length === 0) return;

  for (const pred of pending) {
    pred.pointsAwarded = getPoints(pred.bucket, actualBucket);
    await pred.save();
  }

  // Notify connected clients to refresh the leaderboard
  if (broadcastToMatch) {
    broadcastToMatch(matchId, {
      type: 'leaderboard',
      matchId,
      scoredOver: over,
      innings,
      actualRuns: totalRunsInOver,
      actualBucket,
    });
  }
};

// Aggregate total points per fan for the leaderboard
const getLeaderboard = async (matchId) => {
  const rows = await Prediction.aggregate([
    { $match: { matchId, pointsAwarded: { $ne: null } } },
    {
      $group: {
        _id: '$userId',
        userName: { $first: '$userName' },
        points: { $sum: '$pointsAwarded' },
        predictionsCount: { $sum: 1 },
      },
    },
    { $sort: { points: -1, userName: 1 } },
    { $limit: 50 },
  ]);

  return rows.map((r, idx) => ({
    rank: idx + 1,
    userId: r._id,
    userName: r.userName,
    points: r.points,
    predictionsCount: r.predictionsCount,
  }));
};

module.exports = { scoreCompletedOver, getLeaderboard, getBucket, getPoints };