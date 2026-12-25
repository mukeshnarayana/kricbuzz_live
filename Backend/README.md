# Krikbuzz Live — Backend

Node.js + Express + MongoDB + WebSocket + Redis Pub/Sub + Gemini AI backend for **Krikbuzz Live**, a real-time cricket match centre.

## Features

- **Auth & Roles (`fan`, `admin`)**: JWT authentication with `bcryptjs` password hashing (`POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/getuser`).
- **Live Match Feed & Simulator**: Sequenced deliveries (`{ matchId, seq }` unique index), legal-ball overs and run rate calculation, and an automatic demo ball simulator (`startDemoSimulator`).
- **Real-Time WebSocket Hub (`/ws`)**: Room-based WebSocket fan-out (`ws`), `?since=<seq>` reconnect replay from MongoDB with live-buffer deduplication, and **Redis Pub/Sub** (`match:*`) for multi-instance scaling (`RUN_SIMULATOR=true|false`).
- **Over Predictions & Leaderboard**: Future-over locking, one prediction per fan per over, automatic scoring on over completion (`10` exact, `3` adjacent, `0` otherwise), and live leaderboard aggregation.
- **Fan Chat**: Real-time match chat with a `5 messages / 10 seconds` rate limit (`429`) and AI + word-list moderation (`422`).
- **AI Features (Gemini)**:
  - Non-blocking ball-by-ball commentary (`type: "commentary"`).
  - Grounded **Ask the Match** Q&A (`POST /api/matches/:id/ask`).
  - Non-blocking **Innings Summary** with 3 highlights (`type: "innings_summary"`).
- **API Documentation**: Swagger UI served at `/api-docs` from `swagger.yaml`.

## Prerequisites

- Node.js 18+
- MongoDB (Atlas or local)
- Redis (optional for single-instance; required for multi-instance pub/sub, e.g. Upstash `rediss://...`)
- Google Gemini API key (optional; falls back to local commentary/moderation rules if unset)

## Setup

1. Install dependencies:
   ```bash
   cd Backend
   npm install
   ```

2. Create `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Configure:
   - `DBURL` — MongoDB connection string
   - `PORT` — Server port (default `3000`)
   - `JWT_SECRET` — Random secret for signing JWTs
   - `GEMINI_API_KEY` — Google Gemini API key
   - `REDIS_URL` — Redis TLS/TCP URL (optional; omit for single-instance mode)
   - `RUN_SIMULATOR` — `true` (default) or `false` (for secondary instances)

3. Run the server:
   ```bash
   # Development (auto-reload with nodemon)
   npm run dev

   # Production
   npm start
   ```

4. Open Swagger UI:
   - `http://localhost:3000/api-docs`
   - Health check: `http://localhost:3000/api/health`

## Multi-Instance Scaling (Redis Pub/Sub)

Run two instances sharing the same `DBURL` and `REDIS_URL`:

```powershell
# Terminal 1 (Primary — runs simulator)
$env:PORT=3000; $env:RUN_SIMULATOR="true"; node server.js

# Terminal 2 (Secondary — subscriber only)
$env:PORT=3001; $env:RUN_SIMULATOR="false"; node server.js
```

## Testing

```bash
# Run offline unit tests (scoring, overs/run-rate, rate limiter, moderation)
npm test

# Run all tests (unit + API contract + 50-client WebSocket load & replay test)
# Requires the server running on http://localhost:3000
npm run test:all
```

## Project Structure

```text
Backend/
├── server.js                 # Express app, HTTP + WS server, Swagger UI, simulator wiring
├── swagger.yaml              # OpenAPI 3.0.3 specification
├── ws-test.html              # Standalone browser WebSocket test viewer
├── src/
│   ├── DB/db.config.js       # MongoDB connection
│   ├── models/               # users, matches, ball, predictions, messages
│   ├── middlewares/          # auth (JWT + role), chatratelimit
│   ├── Controllers/          # auth, matches, predictions, chat, ask
│   ├── routes/               # auth, matches, predictions, chat, ask
│   └── services/             # wsHub (Redis Pub/Sub), simulator, scoring, ai
└── tests/
    ├── unit.test.js
    ├── contract.test.js
    └── ws-load.test.js
```
