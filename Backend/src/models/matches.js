const mongoose = require('mongoose');

const matchSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, unique: true, trim: true }, // e.g., "demo"
    title: { type: String, required: true },
    teamA: { type: String, required: true },
    teamB: { type: String, required: true },
    status: { type: String, enum: ['live', 'completed'], default: 'live' },
    innings: { type: Number, default: 1 },
    currentOver: { type: Number, default: 0 }, // 0 = over 1 in progress
    legalBallsInOver: { type: Number, default: 0 }, // 0..5
    totalLegalBalls: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    lastSeq: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Helper to format overs like "2.4" (legal balls only)
matchSchema.methods.getOversString = function () {
  const completedOvers = Math.floor(this.totalLegalBalls / 6);
  const balls = this.totalLegalBalls % 6;
  return `${completedOvers}.${balls}`;
};

// Helper to calculate run rate
matchSchema.methods.getRunRate = function () {
  if (this.totalLegalBalls === 0) return '0.00';
  const oversDecimal = this.totalLegalBalls / 6;
  return (this.runs / oversDecimal).toFixed(2);
};

module.exports = mongoose.model('matches', matchSchema);