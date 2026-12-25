const WINDOW_MS = 10 * 1000; // 10 seconds
const MAX_MESSAGES = 5;

// Map of userId -> array of timestamps (ms)
const userTimestamps = new Map();

exports.chatRateLimit = (req, res, next) => {
  const userId = req.user._id.toString();
  const now = Date.now();

  const recent = (userTimestamps.get(userId) || []).filter(
    (ts) => now - ts < WINDOW_MS
  );

  if (recent.length >= MAX_MESSAGES) {
    return res.status(429).json({
      error: 'Rate limit exceeded: max 5 messages per 10 seconds',
    });
  }

  recent.push(now);
  userTimestamps.set(userId, recent);
  next();
};