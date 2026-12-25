const express = require('express');
const { requireAuth, requireAdmin } = require('../middlewares/auth');
const router = express.Router();
const matches = require('../Controllers/matches')

router.get('/', matches.matches);
router.get('/:id/balls',matches.balls)
router.post('/:id/simulate',requireAuth,requireAdmin,matches.simulate)

module.exports = router;