const path = require("path");
const http = require('http')
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const swaggerUi = require("swagger-ui-express");
const YAML = require("yamljs");
const connectDB = require("./src/DB/db.config");
const authRoutes = require("./src/routes/auth");
const matchRoutes = require('./src/routes/matches');
const predictionRoutes = require('./src/routes/predictions');
const chatRoutes = require('./src/routes/chat');
const askRoutes = require('./src/routes/ask');
const Ball = require('./src/models/ball');
const { generateBallCommentary } = require('./src/services/ai');
const { initRedisPubSub, attachWebSocketServer, broadcastBall, broadcastToMatch } = require('./src/services/wsHub');
const { startDemoSimulator } = require('./src/services/simulator');
dotenv.config({ path: path.join(__dirname, ".env") });

const app = express();
const swaggerDocument = YAML.load(path.join(__dirname, "swagger.yaml"));

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check routes
app.get("/", (req, res) => {
  res.status(200).json({ message: "Server is running" });
});

// Swagger UI
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Non-blocking ball broadcast + async AI commentary
const handleNewBall = (ball) => {
  // 1. Immediately broadcast the ball (< 1s)
  broadcastBall(ball);

  // 2. Generate AI commentary asynchronously (non-blocking)
  generateBallCommentary(ball)
    .then(async (commentary) => {
      await Ball.findByIdAndUpdate(ball._id, { commentary });
      broadcastToMatch(ball.matchId, {
        type: 'commentary',
        seq: ball.seq,
        commentary,
      });
    })
    .catch((err) => console.error('Async commentary update failed:', err.message));
};

// Make handleNewBall available to POST /api/matches/:id/simulate
app.locals.broadcastBall = handleNewBall;

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", askRoutes);

app.get("/api/health", (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;
  const statusCode = isDbConnected ? 200 : 503;

  res.status(statusCode).json({
    status: isDbConnected ? "ok" : "error",
    message: isDbConnected
      ? "API and database are healthy"
      : "API is running, but database is disconnected",
    database: isDbConnected ? "connected" : "disconnected",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// Create HTTP server and attach WebSocket hub
const server = http.createServer(app);
attachWebSocketServer(server);

const PORT = process.env.PORT || 3000;
const shouldRunSimulator = process.env.RUN_SIMULATOR !== 'false';

const startServer = async () => {
  await connectDB();
  await initRedisPubSub();
  server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
    if (shouldRunSimulator) {
      startDemoSimulator(handleNewBall);
    } else {
      console.log('Simulator disabled on this instance (subscriber mode)');
    }
  });
};

startServer();
