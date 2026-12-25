const express = require('express');
const { askMatchQuestion } = require('../Controllers/ask');

const router = express.Router();

router.post('/:id/ask', askMatchQuestion);

module.exports = router;
