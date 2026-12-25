const ChatMessage = require('../models/messages');
const { moderateChatMessage } = require('../services/ai');
const { broadcastToMatch } = require('../services/wsHub');

const getChatHistory = async (req, res) => {
  try {
    const messages = await ChatMessage.find({ matchId: req.params.id })
      .sort({ createdAt: -1 })
      .limit(50);

    return res.json({ messages: messages.reverse() });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load chat messages' });
  }
};

const sendChatMessage = async (req, res) => {
  try {
    const matchId = req.params.id;
    const text = (req.body.text || '').trim();

    if (!text) {
      return res.status(400).json({ error: 'Message text is required' });
    }

    // AI Moderation check -> HTTP 422 if abusive
    const mod = await moderateChatMessage(text);
    if (!mod.allowed) {
      return res.status(422).json({ error: mod.reason || 'Message rejected by moderation' });
    }

    const message = await ChatMessage.create({
      matchId,
      userId: req.user._id,
      userName: req.user.name,
      text,
    });

    const payload = {
      type: 'chat',
      id: message._id,
      matchId,
      userId: req.user._id,
      userName: req.user.name,
      text: message.text,
      createdAt: message.createdAt,
    };

    // Broadcast live to every connected fan in this match room
    broadcastToMatch(matchId, payload);

    return res.status(201).json({ message: payload });
  } catch (err) {
    console.error('Chat error:', err);
    return res.status(500).json({ error: 'Failed to send chat message' });
  }
};

module.exports = { getChatHistory, sendChatMessage };
