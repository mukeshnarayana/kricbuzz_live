const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const WebSocket = require('ws');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const User = require('../src/models/users');
const { generateToken } = require('../src/middlewares/auth');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const WS_URL = BASE_URL.replace(/^http/, 'ws');

test('50-client WebSocket fan-out delivers ball within 1s and reconnect replay works', async () => {
  await mongoose.connect(process.env.DBURL);

  // Create a temporary admin user to trigger POST /api/matches/demo/simulate
  const adminEmail = `ws_admin_${Date.now()}@example.com`;
  const adminUser = await User.create({
    name: 'WS Load Admin',
    email: adminEmail,
    passwordHash: 'AdminPass123!',
    role: 'admin',
  });
  const adminToken = generateToken(adminUser);

  const clients = [];
  try {
    // 1. Connect 50 concurrent WebSocket clients
    await Promise.all(
      Array.from({ length: 50 }, () => {
        return new Promise((resolve, reject) => {
          const ws = new WebSocket(`${WS_URL}/ws?matchId=demo`);
          clients.push(ws);
          ws.once('open', resolve);
          ws.once('error', reject);
        });
      })
    );

    // 2. Listen for the simulated ball across all 50 clients
    let targetSeq = null;
    const receivedAt = new Map();

    const waitForAll50 = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Only ${receivedAt.size}/50 clients received ball seq=${targetSeq} within 2s`));
      }, 2000);

      clients.forEach((ws, idx) => {
        ws.on('message', (raw) => {
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'ball' && (targetSeq === null || msg.seq === targetSeq)) {
            if (!receivedAt.has(idx)) {
              receivedAt.set(idx, { seq: msg.seq, time: Date.now() });
            }
            if (receivedAt.size === 50) {
              clearTimeout(timeout);
              resolve();
            }
          }
        });
      });
    });

    // 3. Trigger a ball via admin simulate API and measure fan-out latency
    const startTime = Date.now();
    const simRes = await fetch(`${BASE_URL}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(simRes.status, 201);
    const simBody = await simRes.json();
    targetSeq = simBody.ball.seq;

    await waitForAll50;
    const maxLatencyMs = Math.max(...Array.from(receivedAt.values()).map((v) => v.time - startTime));
    assert.equal(receivedAt.size, 50);
    assert.ok(maxLatencyMs < 1000, `Expected max latency < 1000ms, got ${maxLatencyMs}ms`);

    // 4. Test reconnect replay (?since=<targetSeq - 3>)
    const since = Math.max(0, targetSeq - 3);
    const replayedSeqs = await new Promise((resolve, reject) => {
      const seqs = [];
      const replayWs = new WebSocket(`${WS_URL}/ws?matchId=demo&since=${since}`);
      const timer = setTimeout(() => {
        replayWs.close();
        resolve(seqs);
      }, 1000);

      replayWs.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          seqs.push(msg.seq);
          if (msg.seq >= targetSeq) {
            clearTimeout(timer);
            replayWs.close();
            resolve(seqs);
          }
        }
      });
      replayWs.on('error', reject);
    });

    assert.ok(replayedSeqs.length >= 1, 'Expected replayed balls');
    for (let i = 1; i < replayedSeqs.length; i += 1) {
      assert.ok(replayedSeqs[i] > replayedSeqs[i - 1], 'Replayed balls must be strictly ordered');
    }
    assert.ok(replayedSeqs.includes(targetSeq), 'Replay must include latest ball');
  } finally {
    clients.forEach((ws) => ws.close());
    await User.deleteOne({ _id: adminUser._id });
    await mongoose.disconnect();
  }
});
