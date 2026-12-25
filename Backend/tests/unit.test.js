const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { getBucket, getPoints } = require('../src/services/scoring');
const Match = require('../src/models/matches');
const { chatRateLimit } = require('../src/middlewares/chatratelimit');
const { moderateChatMessage } = require('../src/services/ai');

test('scoring.getBucket maps runs into correct prediction buckets', () => {
  assert.equal(getBucket(0), '0-5');
  assert.equal(getBucket(5), '0-5');
  assert.equal(getBucket(6), '6-10');
  assert.equal(getBucket(10), '6-10');
  assert.equal(getBucket(11), '11+');
  assert.equal(getBucket(24), '11+');
});

test('scoring.getPoints awards 10 for exact, 3 for adjacent, 0 otherwise', () => {
  assert.equal(getPoints('0-5', '0-5'), 10);
  assert.equal(getPoints('6-10', '6-10'), 10);
  assert.equal(getPoints('11+', '11+'), 10);

  assert.equal(getPoints('0-5', '6-10'), 3);
  assert.equal(getPoints('6-10', '0-5'), 3);
  assert.equal(getPoints('6-10', '11+'), 3);
  assert.equal(getPoints('11+', '6-10'), 3);

  assert.equal(getPoints('0-5', '11+'), 0);
  assert.equal(getPoints('11+', '0-5'), 0);
});

test('Match model calculates legal-ball overs and run rate accurately', () => {
  const zeroMatch = new Match({
    matchId: 'unit-1',
    title: 'Test',
    teamA: 'IND',
    teamB: 'AUS',
    totalLegalBalls: 0,
    runs: 0,
  });
  assert.equal(zeroMatch.getOversString(), '0.0');
  assert.equal(zeroMatch.getRunRate(), '0.00');

  const activeMatch = new Match({
    matchId: 'unit-2',
    title: 'Test',
    teamA: 'IND',
    teamB: 'AUS',
    totalLegalBalls: 14,
    runs: 21,
  });
  assert.equal(activeMatch.getOversString(), '2.2');
  assert.equal(activeMatch.getRunRate(), '9.00');
});

test('chatRateLimit allows 5 messages in 10s and blocks the 6th with 429', () => {
  const userId = new mongoose.Types.ObjectId();
  const req = { user: { _id: userId } };

  let nextCalls = 0;
  let lastStatus = null;
  let lastBody = null;

  const res = {
    status(code) {
      lastStatus = code;
      return this;
    },
    json(body) {
      lastBody = body;
      return this;
    },
  };

  for (let i = 0; i < 5; i += 1) {
    chatRateLimit(req, res, () => {
      nextCalls += 1;
    });
  }
  assert.equal(nextCalls, 5);
  assert.equal(lastStatus, null);

  chatRateLimit(req, res, () => {
    nextCalls += 1;
  });
  assert.equal(nextCalls, 5);
  assert.equal(lastStatus, 429);
  assert.match(lastBody.error, /Rate limit exceeded/i);
});

test('moderateChatMessage blocks abusive words via local guardrail', async () => {
  const result = await moderateChatMessage('you are an idiot');
  assert.equal(result.allowed, false);
  assert.ok(result.reason);
});
