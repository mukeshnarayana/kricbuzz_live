const { WebSocketServer, WebSocket } = require('ws');
const { createClient } = require('redis');
const Ball = require('../models/ball');

// Map of matchId -> Set of connected client wrappers
// Each client wrapper: { ws, isSyncing, buffer }
const rooms = new Map();

let pubClient = null;
let subClient = null;
const CHANNEL_PREFIX = 'match:';

const getRoom = (matchId) => {
  if (!rooms.has(matchId)) {
    rooms.set(matchId, new Set());
  }
  return rooms.get(matchId);
};

const safeSend = (ws, payload) => {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
};

// Format a Ball document into the required WebSocket contract
const formatBallMessage = (ball) => ({
  type: 'ball',
  seq: ball.seq,
  matchId: ball.matchId,
  innings: ball.innings,
  over: ball.over,
  ballInOver: ball.ballInOver,
  isLegal: ball.isLegal,
  runs: ball.runs,
  extraType: ball.extraType,
  isWicket: ball.isWicket,
  batsman: ball.batsman,
  bowler: ball.bowler,
  commentary: ball.commentary || '',
  scoreSnapshot: ball.scoreSnapshot,
});

// Send only to WebSocket clients connected to THIS server instance
const deliverLocally = (matchId, payload) => {
  const room = rooms.get(matchId);
  if (!room) return;

  for (const client of room) {
    if (client.isSyncing && payload.type === 'ball') {
      // Hold live balls until MongoDB replay finishes
      client.buffer.push(payload);
    } else {
      safeSend(client.ws, payload);
    }
  }
};

// Broadcast across ALL server instances via Redis (or locally if Redis is off)
const broadcastToMatch = (matchId, payload) => {
  if (pubClient && pubClient.isReady) {
    pubClient
      .publish(`${CHANNEL_PREFIX}${matchId}`, JSON.stringify(payload))
      .catch((err) => {
        console.error('Redis publish error:', err.message);
        deliverLocally(matchId, payload);
      });
  } else {
    deliverLocally(matchId, payload);
  }
};

const broadcastBall = (ball) => {
  broadcastToMatch(ball.matchId, formatBallMessage(ball));
};

// Connect Redis publisher & subscriber clients
const initRedisPubSub = async () => {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    console.log('No REDIS_URL found — WebSocket hub running in single-instance mode');
    return;
  }

  pubClient = createClient({
    url: redisUrl,
    pingInterval: 30000,
    socket: {
      keepAlive: true,
      reconnectStrategy: (retries) => Math.min(retries * 200, 5000),
    },
  });
  subClient = pubClient.duplicate();

  pubClient.on('error', (err) => console.error('Redis Pub error:', err.message));
  subClient.on('error', (err) => console.error('Redis Sub error:', err.message));

  await Promise.all([pubClient.connect(), subClient.connect()]);

  // Subscribe to all match:* channels
  await subClient.pSubscribe(`${CHANNEL_PREFIX}*`, (message, channel) => {
    try {
      const matchId = channel.slice(CHANNEL_PREFIX.length);
      const payload = JSON.parse(message);
      deliverLocally(matchId, payload);
    } catch (err) {
      console.error('Redis message parse error:', err.message);
    }
  });

  console.log('Redis Pub/Sub connected for multi-instance WebSocket scaling');
};

// Attach WebSocketServer to your existing HTTP server
const attachWebSocketServer = (httpServer) => {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host}`);
      const matchId = url.searchParams.get('matchId') || 'demo';
      const sinceParam = url.searchParams.get('since');
      const hasSince = sinceParam !== null && sinceParam !== '';
      const since = hasSince ? parseInt(sinceParam, 10) || 0 : 0;

      const client = {
        ws,
        isSyncing: hasSince,
        buffer: [],
      };

      const room = getRoom(matchId);
      room.add(client);

      ws.on('close', () => {
        room.delete(client);
        if (room.size === 0) {
          rooms.delete(matchId);
        }
      });

      ws.on('error', (err) => {
        console.error('WebSocket client error:', err.message);
      });

      // Replay missed balls in order if client provided ?since=<seq>
      if (hasSince) {
        const missedBalls = await Ball.find({
          matchId,
          seq: { $gt: since },
        }).sort({ seq: 1 });

        let lastSentSeq = since;
        for (const ball of missedBalls) {
          safeSend(ws, formatBallMessage(ball));
          lastSentSeq = ball.seq;
        }

        // Flush any live balls that arrived while MongoDB was querying
        client.buffer.sort((a, b) => a.seq - b.seq);
        for (const livePayload of client.buffer) {
          if (livePayload.seq > lastSentSeq) {
            safeSend(ws, livePayload);
            lastSentSeq = livePayload.seq;
          }
        }

        client.buffer = [];
        client.isSyncing = false;
      }
    } catch (err) {
      console.error('WebSocket connection error:', err);
      ws.close();
    }
  });

  console.log('WebSocket hub attached at /ws');
  return wss;
};

module.exports = {
  initRedisPubSub,
  attachWebSocketServer,
  broadcastToMatch,
  broadcastBall,
};
