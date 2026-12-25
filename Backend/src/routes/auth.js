const express = require('express');
const auth = require('../Controllers/auth');
const middle = require('../middlewares/auth')

const router = express.Router();

router.post('/signup', auth.signup);
router.post('/login', auth.login);
router.get('/getuser',middle.requireAuth,auth.userprofile);

module.exports = router;
