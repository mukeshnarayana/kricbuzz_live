# Krikbuzz Live — Architecture

## System Diagram

```mermaid
flowchart LR
  User["Fan / Admin Browser (React + Vite PWA)"]
  REST["Express REST API (/api/*)"]
  WS["WebSocket Hub (/ws)"]
  Sim["Demo Simulator (simulator.js)"]
  Score["Scoring Service (scoring.js)"]
  AI["Gemini AI (ai.js / gemini-2.5-flash)"]
  Redis["Upstash Redis Pub/Sub (match:*)"]
  DB["MongoDB (users, matches, balls, predictions, chatmessages)"]

  User -->|HTTPS JSON + JWT| REST
  User <-->|WSS /ws?matchId=demo&since=seq| WS
  REST --> DB
  REST -->|Chat moderation & Ask AI| AI
  REST -->|Broadcast chat / simulate| WS
  Sim -->|Save match & ball| DB
  Sim -->|Immediate ball| WS
  Sim -->|Async commentary & innings summary| AI
  AI -->|Broadcast commentary / summary| WS
  Sim -->|On 6th legal ball| Score
  Score -->|Score pending predictions| DB
  Score -->|Broadcast leaderboard event| WS
  WS <-->|Publish / pSubscribe match:*| Redis
```

---

## Data Model (MongoDB Collections)

1. **`users`** (`Backend/src/models/users.js`)
   - Fields: `name`, `email` (unique, lowercase), `passwordHash` (hashed via `bcryptjs` `pre('save')` hook), `role` (`'fan' | 'admin'`, default `'fan'`), `timestamps`.
2. **`matches`** (`Backend/src/models/matches.js`)
   - Fields: `matchId` (unique, e.g. `'demo'`), `title`, `teamA`, `teamB`, `status` (`'live' | 'completed'`), `innings`, `currentOver` (0-based), `legalBallsInOver` (0..5), `totalLegalBalls`, `runs`, `wickets`, `lastSeq`.
   - Methods: `getOversString()` (legal balls only), `getRunRate()`.
3. **`balls`** (`Backend/src/models/ball.js`)
   - Fields: `matchId`, `seq`, `innings`, `over` (1-based), `ballInOver`, `isLegal`, `runs`, `extraType` (`'none' | 'wide' | 'noball'`), `isWicket`, `batsman`, `bowler`, `commentary`, `scoreSnapshot` (`runs`, `wickets`, `overs`, `runRate`).
   - Index: `{ matchId: 1, seq: 1 }` (**unique** — guarantees strict ordering and zero duplicate sequence numbers).
4. **`predictions`** (`Backend/src/models/predictions.js`)
   - Fields: `matchId`, `userId` (ref `User`), `userName`, `innings`, `over` (1-based), `bucket` (`'0-5' | '6-10' | '11+'`), `pointsAwarded` (`null` until over completes; `10` exact, `3` adjacent, `0` otherwise).
   - Index: `{ matchId: 1, userId: 1, innings: 1, over: 1 }` (**unique** — enforces one prediction per fan per over).
5. **`chatmessages`** (`Backend/src/models/messages.js`)
   - Fields: `matchId`, `userId` (ref `User`), `userName`, `text` (max 500 chars), `timestamps`.

---

## Real-Time Fan-Out & Reconnect Replay

- **Ordered Reconnect (`?since=<seq>`)**:
  1. On WebSocket connection, `wsHub.js` marks the client `isSyncing = true` when `since` is provided.
  2. Any live `ball` events arriving while MongoDB is queried are queued in `client.buffer`.
  3. Missed balls (`seq > since`) are streamed from MongoDB in ascending `seq` order, followed by deduplicated buffered live balls (`seq > lastSentSeq`), after which `isSyncing` is set to `false`.
- **Multi-Instance Scaling (`Redis Pub/Sub`)**:
  - `broadcastToMatch` publishes JSON payloads to `match:<matchId>` on Redis (`rediss://...`).
  - Every server instance subscribes to `match:*` via `pSubscribe` and delivers messages to its locally connected WebSocket room (`deliverLocally`).
  - Only the primary instance runs the demo simulator (`RUN_SIMULATOR=true`); secondary instances set `RUN_SIMULATOR=false`.

---

## Key Trade-Offs

| Decision | Trade-off | Rationale |
|---|---|---|
| **Non-blocking AI commentary** | Commentary arrives slightly after the ball (`type: "commentary"`) | Keeps live ball delivery `< 1s` regardless of Gemini API latency. |
| **Redis Pub/Sub (`match:*`)** | Requires Redis for multi-instance fan-out; falls back to local rooms if `REDIS_URL` is absent | Simple horizontal scaling across multiple Node processes without sticky sessions, with `pingInterval: 30000` to keep Upstash TLS sockets alive. |
| **In-memory chat rate limiter** | Per-instance sliding window (`5 msgs / 10s`); not shared across multiple servers | Zero external latency for single-instance; can be swapped to Redis `INCR`/`EXPIRE` if rate limits must be global across instances. |
| **Fail-open AI moderation + local blocklist** | Obvious profanity is always blocked locally; subtle abuse passes if Gemini times out | Prevents chat downtime when external AI APIs are slow or rate-limited. |
| **Browser `Notification` API + `localStorage` PWA cache** | Wicket alerts only fire while a browser tab/PWA is open (not background push via VAPID) | Zero backend push-subscription complexity while still delivering instant wicket alerts and offline scorecard viewing. |
