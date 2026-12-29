const express = require('express');
const ctrl = require('../controllers/chatController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { aiLimiter } = require('../middleware/rateLimiter');
const { chatMessageSchema } = require('../utils/validators');

const router = express.Router();

router.get('/status', ctrl.getAiStatus);

router.use(authenticate);
router.get('/conversations', ctrl.getMyConversations);
router.get('/active', ctrl.getOrCreateActiveConversation);
router.post('/conversations', ctrl.startNewConversation);
router.post('/message', aiLimiter, validate(chatMessageSchema), ctrl.sendMessage);

module.exports = router;
