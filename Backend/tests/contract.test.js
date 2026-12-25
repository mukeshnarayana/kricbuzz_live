const test = require('node:test');
const assert = require('node:assert/strict');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

const requestJson = async (path, options = {}) => {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
};

test('API contract: health, auth, roles, matches, predictions, chat, and ask', async () => {
  // 1. Health
  const health = await requestJson('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.status, 'ok');

  // 2. Auth signup + login + getuser
  const uniqueEmail = `test_${Date.now()}@example.com`;
  const signup = await requestJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Contract Tester',
      email: uniqueEmail,
      password: 'Password123!',
    }),
  });
  assert.equal(signup.status, 201);
  assert.equal(signup.body.success, true);

  const login = await requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: uniqueEmail,
      password: 'Password123!',
    }),
  });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);
  const fanToken = login.body.token;

  const unauthProfile = await requestJson('/api/auth/getuser');
  assert.equal(unauthProfile.status, 401);

  const authProfile = await requestJson('/api/auth/getuser', {
    headers: { Authorization: `Bearer ${fanToken}` },
  });
  assert.equal(authProfile.status, 200);
  assert.equal(authProfile.body.data.email, uniqueEmail);

  // 3. Matches & balls
  const matchesRes = await requestJson('/api/matches');
  assert.equal(matchesRes.status, 200);
  assert.ok(Array.isArray(matchesRes.body.matches));
  const demo = matchesRes.body.matches.find((m) => m.matchId === 'demo');
  assert.ok(demo, 'demo match should exist');

  const ballsRes = await requestJson('/api/matches/demo/balls');
  assert.equal(ballsRes.status, 200);
  assert.ok(Array.isArray(ballsRes.body.balls));

  // 4. Admin role enforcement
  const simAsFan = await requestJson('/api/matches/demo/simulate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fanToken}` },
  });
  assert.equal(simAsFan.status, 403);

  // 5. Predictions (invalid, locked, valid future over, duplicate, leaderboard)
  const badPred = await requestJson('/api/matches/demo/predictions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ innings: demo.innings, over: 20, bucket: 'invalid' }),
  });
  assert.equal(badPred.status, 400);

  const completedOvers = parseInt(String(demo.overs).split('.')[0], 10) || 0;
  const currentActiveOver = completedOvers + 1;
  const lockedPred = await requestJson('/api/matches/demo/predictions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ innings: demo.innings, over: currentActiveOver, bucket: '0-5' }),
  });
  assert.equal(lockedPred.status, 409);

  const futureOver = currentActiveOver + 5;
  const okPred = await requestJson('/api/matches/demo/predictions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ innings: demo.innings, over: futureOver, bucket: '6-10' }),
  });
  assert.equal(okPred.status, 201);
  assert.equal(okPred.body.prediction.bucket, '6-10');

  const dupPred = await requestJson('/api/matches/demo/predictions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ innings: demo.innings, over: futureOver, bucket: '11+' }),
  });
  assert.equal(dupPred.status, 409);

  const leaderboard = await requestJson('/api/matches/demo/leaderboard');
  assert.equal(leaderboard.status, 200);
  assert.ok(Array.isArray(leaderboard.body.leaderboard));

  // 6. Chat (empty 400, abusive 422, normal 201, rate limit 429)
  const emptyChat = await requestJson('/api/matches/demo/chat', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ text: '   ' }),
  });
  assert.equal(emptyChat.status, 400);

  const abusiveChat = await requestJson('/api/matches/demo/chat', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ text: 'you are an idiot' }),
  });
  assert.equal(abusiveChat.status, 422);

  // Use a fresh user for the 5-per-10s rate limit burst test (since emptyChat/abusiveChat also hit chatRateLimit)
  const rlEmail = `rl_${Date.now()}@example.com`;
  await requestJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name: 'RateLimit Tester', email: rlEmail, password: 'Password123!' }),
  });
  const rlLogin = await requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: rlEmail, password: 'Password123!' }),
  });
  const rlToken = rlLogin.body.token;

  const burstResults = await Promise.all(
    Array.from({ length: 6 }, (_, idx) =>
      requestJson('/api/matches/demo/chat', {
        method: 'POST',
        headers: { Authorization: `Bearer ${rlToken}` },
        body: JSON.stringify({ text: `Great shot #${idx + 1}!` }),
      })
    )
  );
  const statuses = burstResults.map((r) => r.status);
  assert.equal(statuses.filter((s) => s === 201).length, 5, `Expected 5 x 201, got ${statuses}`);
  assert.equal(statuses.filter((s) => s === 429).length, 1, `Expected 1 x 429, got ${statuses}`);

  const chatHistory = await requestJson('/api/matches/demo/chat');
  assert.equal(chatHistory.status, 200);
  assert.ok(Array.isArray(chatHistory.body.messages));

  // 7. Ask the match
  const badAsk = await requestJson('/api/matches/demo/ask', {
    method: 'POST',
    body: JSON.stringify({ question: '' }),
  });
  assert.equal(badAsk.status, 400);

  const askRes = await requestJson('/api/matches/demo/ask', {
    method: 'POST',
    body: JSON.stringify({ question: 'Who is the top scorer?' }),
  });
  assert.equal(askRes.status, 200);
  assert.ok(typeof askRes.body.answer === 'string' && askRes.body.answer.length > 0);
});
