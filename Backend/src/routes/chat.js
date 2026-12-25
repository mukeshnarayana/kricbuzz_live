const express = require('express');
const { requireAuth } = require('../middlewares/auth');
const { chatRateLimit } = require('../middlewares/ChatRateLimit');
const { getChatHistory, sendChatMessage } = require('../Controllers/chat');

const router = express.Router();

router.get('/:id/chat', getChatHistory);
router.post('/:id/chat', requireAuth, chatRateLimit, sendChatMessage);

module.exports = router;
