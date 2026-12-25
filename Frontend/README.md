# Krikbuzz Live — Frontend

Mobile-first, responsive **React + Tailwind CSS + Vite (PWA)** frontend for **Krikbuzz Live**, connecting to the Node.js + Express + WebSocket backend.

## Features

- **Live Scoreboard & Recent Deliveries**: Sticky header navigation, live connection status indicator (`Live`, `Connecting`, `Reconnecting`, `Offline`), orange live score card (runs/wickets, legal-ball overs, CRR), recent 3 deliveries strip, and an admin-only **Bowl Next Ball** trigger (`user.role === 'admin'`).
- **Live Ball-by-Ball Feed**: Newest-first delivery cards with run/wicket/extra badges (`0`, `1`, `2`, `4`, `6`, `W`, `WD`, `NB`), `"Generating commentary..."` shimmer until async AI commentary arrives, and dismissible **AI Innings Summary** cards (3 highlights).
- **Real-Time WebSocket Client (`useMatchWS`)**: Connects to `/ws?matchId=demo&since=<lastSeq>` with exponential backoff reconnection and replay tracking (`isReplayingRef`) so historical wickets never trigger duplicate notifications.
- **Over Predictions & Live Leaderboard**: Pick a future over and runs bucket (`0-5`, `6-10`, `11+`), handle locked/duplicate `409` responses, and view the live leaderboard.
- **Fan Chat**: Real-time match chat with inline error banners for `429` (rate limit) and `422` (AI moderation).
- **Ask the Match (AI + Voice)**: Grounded Q&A with quick-question chips and browser **Voice Input** (`SpeechRecognition` / `webkitSpeechRecognition`).
- **Browser Wicket Alerts**: Pure frontend `Notification` API alerts (`Enable Wicket Alerts` → `Wicket Alerts On`) firing only on live wickets.
- **Offline PWA Support**: Configured with `vite-plugin-pwa` (`manifest.webmanifest` + service worker) and `localStorage` scorecard caching with an `"Offline — showing cached score"` banner.
- **Accessibility**: Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), `role="tablist"` / `role="tab"` with arrow-key navigation, `Escape` to close modals, visible focus rings, and `aria-live="polite"` regions.

## Prerequisites

- Node.js 18+
- Running Krikbuzz Live Backend (default `http://localhost:3000`)

## Setup

1. Install dependencies:
   ```bash
   cd Frontend
   npm install
   ```

2. Create `.env` from `.env.example` (optional if using defaults):
   ```bash
   cp .env.example .env
   ```
   Variables:
   - `VITE_API_URL` (default `http://localhost:3000`)
   - `VITE_WS_URL` (default `ws://localhost:3000`)

3. Start the dev server:
   ```bash
   npm run dev
   ```

4. Build for production (generates `dist/` + PWA service worker):
   ```bash
   npm run build
   npm run preview
   ```

## Project Structure

```text
Frontend/
├── index.html
├── vite.config.js            # Vite + Tailwind CSS + VitePWA manifest/workbox config
├── public/icon.svg
└── src/
    ├── App.jsx               # Main layout, tabs, offline cache, WS + REST orchestration
    ├── index.css             # Tailwind import + focus-visible styles
    ├── api/client.js         # Fetch wrapper + JWT localStorage session helpers
    ├── hooks/useMatchWS.js   # WebSocket connection, ?since= replay, backoff reconnect
    ├── utils/notifications.js# Browser Notification API permission & wicket alerts
    └── components/
        ├── Scoreboard.jsx
        ├── WicketAlertButton.jsx
        ├── BallFeed.jsx
        ├── InningsSummary.jsx
        ├── Predictions.jsx
        ├── Leaderboard.jsx
        ├── Chat.jsx
        ├── AskMatch.jsx
        └── AuthModal.jsx
```
