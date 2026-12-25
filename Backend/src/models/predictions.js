const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true }, // 1-based over number (e.g., over 4)
    bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    pointsAwarded: { type: Number, default: null }, // null until the over finishes
  },
  { timestamps: true }
);

// Enforces ONE prediction per fan per over at the database level
predictionSchema.index(
  { matchId: 1, userId: 1, innings: 1, over: 1 },
  { unique: true }
);

module.exports = mongoose.model('predictions', predictionSchema);