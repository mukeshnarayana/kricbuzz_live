const { GoogleGenAI } = require('@google/genai');

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

const MODEL = 'gemini-3.5-flash-lite';

const BLOCKED_WORDS = ['idiot', 'stupid', 'loser', 'hate', 'trash', 'abuse', 'fuck', 'shit'];

// 1. Chat Moderation (existing)
const moderateChatMessage = async (text) => {
  const lower = text.toLowerCase();
  if (BLOCKED_WORDS.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
    return { allowed: false, reason: 'Message contains inappropriate language' };
  }

  if (!ai) return { allowed: true };

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `You are a cricket fan chat moderator. Classify the following message as SAFE or ABUSIVE (harassment, slurs, profanity, hate speech, threats, or severe insults). Normal sports banter is SAFE. Reply with ONLY one word: SAFE or ABUSIVE.\n\nMessage: "${text}"`,
    });

    const verdict = (response.text || '').trim().toUpperCase();
    if (verdict.includes('ABUSIVE')) {
      return { allowed: false, reason: 'Message blocked by AI moderation' };
    }
    return { allowed: true };
  } catch (err) {
    console.error('Moderation error:', err.message);
    return { allowed: true };
  }
};

// 2. Non-blocking 1-line AI Commentary
const generateBallCommentary = async (ball) => {
  const fallback = ball.isWicket
    ? `WICKET! ${ball.bowler} gets ${ball.batsman} out!`
    : ball.extraType !== 'none'
    ? `${ball.extraType.toUpperCase()} by ${ball.bowler}, +${ball.runs} run.`
    : `${ball.batsman} scores ${ball.runs} run${ball.runs === 1 ? '' : 's'} off ${ball.bowler}.`;

  if (!ai) return fallback;

  try {
    const ballSummary = {
      over: `${ball.over}.${ball.ballInOver}`,
      batsman: ball.batsman,
      bowler: ball.bowler,
      runs: ball.runs,
      isWicket: ball.isWicket,
      extraType: ball.extraType,
      score: ball.scoreSnapshot ? `${ball.scoreSnapshot.runs}/${ball.scoreSnapshot.wickets}` : '',
    };

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `Write ONE punchy, exciting cricket commentary sentence (max 18 words) based strictly on this ball data. Do not invent any extra stats or facts.\n\nBall: ${JSON.stringify(ballSummary)}`,
    });

    return (response.text || '').trim() || fallback;
  } catch (err) {
    console.error('Commentary error:', err.message);
    return fallback;
  }
};

// 3. Grounded "Ask the Match" Q&A
const answerMatchQuestion = async (question, statsJson) => {
  if (!ai) {
    return 'AI service is not configured. Please set GEMINI_API_KEY.';
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `You are Krikbuzz Live's match analyst. Answer the user's question using ONLY the JSON match data provided below.
Rules:
1. NEVER invent, guess, or assume any number, player, or event not in the JSON.
2. If the JSON data does not contain enough information to answer the question (for example, weather, pitch report, or player ages), politely refuse and state that the match data does not have that information.
3. Keep the answer concise and clear (1-3 sentences).

Match Data JSON:
${JSON.stringify(statsJson, null, 2)}

User Question: "${question}"`,
    });

    return (response.text || '').trim() || "I couldn't generate an answer from the current match data.";
  } catch (err) {
    console.error('Ask AI error:', err.message);
    throw err;
  }
};

// 4. G2: AI Innings Summary with 3 Highlights
const generateInningsSummary = async (statsJson) => {
  const fallback = [
    `Innings ${statsJson.innings} finished at ${statsJson.runs}/${statsJson.wickets} in ${statsJson.overs} overs.`,
    statsJson.topScorers[0]
      ? `Top scorer: ${statsJson.topScorers[0].batsman} with ${statsJson.topScorers[0].runs} runs.`
      : 'No batting leaders recorded.',
    statsJson.topWicketTakers[0]
      ? `Top bowler: ${statsJson.topWicketTakers[0].bowler} with ${statsJson.topWicketTakers[0].wickets} wickets.`
      : 'No wickets fell in this innings.',
  ];

  if (!ai) return fallback;

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `You are Krikbuzz Live's analyst. Summarize this completed cricket innings with EXACTLY 3 short, exciting highlights.
Rules:
1. Use ONLY the numbers, players, and events present in the JSON below. Never invent stats.
2. Return ONLY a JSON array of 3 strings, nothing else (no markdown, no code fences).

Innings Data:
${JSON.stringify(statsJson, null, 2)}`,
    });

    const raw = (response.text || '').trim().replace(/^```json\s*/i, '').replace(/```$/, '').trim();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 3) {
      return parsed;
    }
    return fallback;
  } catch (err) {
    console.error('Innings summary error:', err.message);
    return fallback;
  }
};

module.exports = {
  ai,
  MODEL,
  moderateChatMessage,
  generateBallCommentary,
  answerMatchQuestion,
  generateInningsSummary,
};