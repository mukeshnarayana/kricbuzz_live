const Match = require('../models/matches');
const Ball = require('../models/ball');
const { answerMatchQuestion } = require('../services/ai');

const askMatchQuestion = async (req, res) => {
  try {
    const matchId = req.params.id;
    const question = (req.body.question || '').trim();

    if (!question) {
      return res.status(400).json({ error: 'question is required' });
    }

    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const balls = await Ball.find({ matchId, innings: match.innings }).sort({ seq: 1 });

    // Compute exact batting & bowling stats from stored balls
    const battingMap = {};
    const bowlingMap = {};

    for (const b of balls) {
      if (!battingMap[b.batsman]) {
        battingMap[b.batsman] = { batsman: b.batsman, runs: 0, ballsFaced: 0 };
      }
      if (!bowlingMap[b.bowler]) {
        bowlingMap[b.bowler] = { bowler: b.bowler, wickets: 0, runsConceded: 0 };
      }

      if (b.extraType === 'none') {
        battingMap[b.batsman].runs += b.runs;
        battingMap[b.batsman].ballsFaced += 1;
      }

      bowlingMap[b.bowler].runsConceded += b.runs;
      if (b.isWicket) {
        bowlingMap[b.bowler].wickets += 1;
      }
    }

    const topScorers = Object.values(battingMap).sort((a, b) => b.runs - a.runs);
    const topWicketTakers = Object.values(bowlingMap).sort((a, b) => b.wickets - a.wickets);

    const recentBalls = balls.slice(-5).map((b) => ({
      over: `${b.over}.${b.ballInOver}`,
      batsman: b.batsman,
      bowler: b.bowler,
      runs: b.runs,
      isWicket: b.isWicket,
      extraType: b.extraType,
    }));

    const statsJson = {
      matchTitle: match.title,
      innings: match.innings,
      runs: match.runs,
      wickets: match.wickets,
      overs: match.getOversString(),
      runRate: match.getRunRate(),
      totalBallsRecorded: balls.length,
      topScorers,
      topWicketTakers,
      recentBalls,
    };

    const answer = await answerMatchQuestion(question, statsJson);
    return res.json({ answer });
  } catch (err) {
    console.error('Ask route error:', err);
    return res.status(500).json({ error: 'Failed to answer question' });
  }
};

module.exports = { askMatchQuestion };
