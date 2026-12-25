const Match = require('../models/matches');
const Ball = require('../models/ball');
const { simulateNextBall } = require('../services/simulator');


exports.matches =  async(req,res) => {
    try {
    const Matches = await Match.find().sort({ createdAt: -1 });
    const data = Matches.map((m) => ({
      id: m.matchId,
      matchId: m.matchId,
      title: m.title,
      teamA: m.teamA,
      teamB: m.teamB,
      status: m.status,
      innings: m.innings,
      runs: m.runs,
      wickets: m.wickets,
      overs: m.getOversString(),
      runRate: m.getRunRate(),
      lastSeq: m.lastSeq,
    }));
    res.json({ matches: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch matches' });
  }
}


exports.balls = async (req, res) => {
  try {
    const matchId = req.params.id;
    const Balls = await Ball.find({ matchId }).sort({ seq: 1 });
    const data = Balls.map((b) => ({
      seq: b.seq,
      matchId: b.matchId,
      innings: b.innings,
      over: b.over,
      ballInOver: b.ballInOver,
      isLegal: b.isLegal,
      runs: b.runs,
      extraType: b.extraType,
      isWicket: b.isWicket,
      batsman: b.batsman,
      bowler: b.bowler,
      commentary: b.commentary || '',
      scoreSnapshot: b.scoreSnapshot,
      createdAt: b.createdAt,
    }));
    res.json({ balls: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch balls' });
  }
};

exports.simulate = async(req,res) => {
    try {
    const result = await simulateNextBall(req.params.id, req.app.locals.broadcastBall);
    if (!result) {
      return res.status(404).json({ error: 'Match not found' });
    }
    res.status(201).json({ ball: result.ball });
  } catch (err) {
    res.status(500).json({ error: 'Failed to simulate ball' });
  }
}