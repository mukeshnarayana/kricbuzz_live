const mongoose = require('mongoose');

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    seq: { type: Number, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true }, // 1-based display over (e.g. 1, 2, 3...)
    ballInOver: { type: Number, required: true }, // 1..6 for legal balls
    isLegal: { type: Boolean, required: true, default: true },
    runs: { type: Number, required: true, default: 0 },
    extraType: { type: String, enum: ['none', 'wide', 'noball'], default: 'none' },
    isWicket: { type: Boolean, required: true, default: false },
    batsman: { type: String, required: true },
    bowler: { type: String, required: true },
    commentary: { type: String, default: '' },
    scoreSnapshot: {
      runs: Number,
      wickets: Number,
      overs: String,
      runRate: String,
    },
  },
  { timestamps: true }
);

// Guarantees unique sequence numbers per match
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

module.exports = mongoose.model('balls', ballSchema);