const express = require('express');
const router = express.Router();
const { responderChatbot } = require('../controllers/chatController');

router.post('/', responderChatbot);

module.exports = router;