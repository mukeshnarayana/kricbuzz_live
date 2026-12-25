const Match = require('../models/matches');
const Ball = require('../models/ball');
const { scoreCompletedOver } = require('./scoring');
const { broadcastToMatch } = require('./wsHub');
const { generateInningsSummary } = require('./ai');

const BATSMEN = ['Rohit', 'Virat', 'Surya', 'Hardik', 'Jadeja', 'Gill'];
const BOWLERS = ['Starc', 'Cummins', 'Hazlewood', 'Zampa', 'Maxwell'];

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Weighted cricket outcomes
const pickOutcome = () => {
  const r = Math.random();
  if (r < 0.06) return { runs: 0, isWicket: true, isLegal: true, extraType: 'none' };
  if (r < 0.11) return { runs: 1, isWicket: false, isLegal: false, extraType: 'wide' };
  if (r < 0.14) return { runs: 1, isWicket: false, isLegal: false, extraType: 'noball' };
  if (r < 0.35) return { runs: 0, isWicket: false, isLegal: true, extraType: 'none' };
  if (r < 0.65) return { runs: 1, isWicket: false, isLegal: true, extraType: 'none' };
  if (r < 0.78) return { runs: 2, isWicket: false, isLegal: true, extraType: 'none' };
  if (r < 0.92) return { runs: 4, isWicket: false, isLegal: true, extraType: 'none' };
  return { runs: 6, isWicket: false, isLegal: true, extraType: 'none' };
};

// Auto-create the "demo" match on server startup
const ensureDemoMatch = async () => {
  let match = await Match.findOne({ matchId: 'demo' });
  if (!match) {
    match = await Match.create({
      matchId: 'demo',
      title: 'IND vs AUS - Live Demo',
      teamA: 'IND',
      teamB: 'AUS',
      status: 'live',
    });
    console.log('Created demo match');
  }
  return match;
};

const buildInningsStats = async (matchId, inningsNumber, summarySnapshot) => {
  const balls = await Ball.find({ matchId, innings: inningsNumber }).sort({ seq: 1 });
  const battingMap = {};
  const bowlingMap = {};

  for (const b of balls) {
    if (!battingMap[b.batsman]) battingMap[b.batsman] = { batsman: b.batsman, runs: 0, ballsFaced: 0 };
    if (!bowlingMap[b.bowler]) bowlingMap[b.bowler] = { bowler: b.bowler, wickets: 0, runsConceded: 0 };
    if (b.extraType === 'none') {
      battingMap[b.batsman].runs += b.runs;
      battingMap[b.batsman].ballsFaced += 1;
    }
    bowlingMap[b.bowler].runsConceded += b.runs;
    if (b.isWicket) bowlingMap[b.bowler].wickets += 1;
  }

  return {
    matchId,
    innings: inningsNumber,
    ...summarySnapshot,
    topScorers: Object.values(battingMap).sort((a, b) => b.runs - a.runs).slice(0, 3),
    topWicketTakers: Object.values(bowlingMap).sort((a, b) => b.wickets - a.wickets).slice(0, 3),
  };
};

// Generate and save ONE ball (used by both auto-loop and admin API)
const simulateNextBall = async (matchId, onBallCreated, onOverCompleted = broadcastToMatch) => {
  const match = await Match.findOne({ matchId });
  if (!match) return null;

  // Reset match if 20 overs or 10 wickets reached (keeps demo looping forever)
  if (match.totalLegalBalls >= 120 || match.wickets >= 10) {
    const finishedInnings = match.innings;
    const summarySnapshot = {
      runs: match.runs,
      wickets: match.wickets,
      overs: match.getOversString(),
      runRate: match.getRunRate(),
    };

    // Non-blocking AI innings summary with 3 highlights
    buildInningsStats(match.matchId, finishedInnings, summarySnapshot)
      .then((stats) => generateInningsSummary(stats).then((highlights) => ({ stats, highlights })))
      .then(({ stats, highlights }) => {
        broadcastToMatch(match.matchId, {
          type: 'innings_summary',
          matchId: match.matchId,
          innings: finishedInnings,
          score: `${stats.runs}/${stats.wickets} (${stats.overs})`,
          highlights,
        });
      })
      .catch((err) => console.error('Innings summary broadcast failed:', err.message));

    match.innings = match.innings === 1 ? 2 : 1;
    match.currentOver = 0;
    match.legalBallsInOver = 0;
    match.totalLegalBalls = 0;
    match.runs = 0;
    match.wickets = 0;
  }

  const outcome = pickOutcome();
  match.lastSeq += 1;
  match.runs += outcome.runs;
  if (outcome.isWicket) match.wickets += 1;

  if (outcome.isLegal) {
    match.totalLegalBalls += 1;
    match.legalBallsInOver += 1;
  }

  const displayOver = match.currentOver + 1;
  const ballInOver = outcome.isLegal ? match.legalBallsInOver : match.legalBallsInOver + 1;

  const scoreSnapshot = {
    runs: match.runs,
    wickets: match.wickets,
    overs: match.getOversString(),
    runRate: match.getRunRate(),
  };

  // Advance over after 6th legal ball
  if (match.legalBallsInOver === 6) {
    match.currentOver += 1;
    match.legalBallsInOver = 0;
  }

  await match.save();

  const ball = await Ball.create({
    matchId: match.matchId,
    seq: match.lastSeq,
    innings: match.innings,
    over: displayOver,
    ballInOver,
    isLegal: outcome.isLegal,
    runs: outcome.runs,
    extraType: outcome.extraType,
    isWicket: outcome.isWicket,
    batsman: pickRandom(BATSMEN),
    bowler: pickRandom(BOWLERS),
    scoreSnapshot,
  });

  // Score completed over when the 6th legal ball is bowled
  if (outcome.isLegal && ball.ballInOver === 6) {
    scoreCompletedOver(match.matchId, ball.innings, ball.over, onOverCompleted).catch((err) =>
      console.error('Scoring error:', err)
    );
  }

  // Callback for WebSocket broadcast (and async AI commentary later)
  if (onBallCreated) {
    onBallCreated(ball, match);
  }

  return { ball, match };
};

// Start the 1-minute infinite loop for the demo match
const startDemoSimulator = (onBallCreated) => {
  ensureDemoMatch().then(() => {
    console.log('Starting demo ball simulator (every 1m)...');
    setInterval(() => {
      simulateNextBall('demo', onBallCreated).catch((err) =>
        console.error('Simulator error:', err)
      );
    }, 60000);
  });
};

module.exports = { ensureDemoMatch, simulateNextBall, startDemoSimulator };