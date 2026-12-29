const express = require('express');
const ctrl = require('../controllers/supportController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { supportTicketCreateSchema } = require('../utils/validators');

const router = express.Router();

router.use(authenticate);

// Customer + shared conversation endpoints
router.post('/handoff', ctrl.requestHandoff);
router.post('/tickets', validate(supportTicketCreateSchema), ctrl.createTicket);
router.get('/tickets/mine', ctrl.listMyTickets);
router.get('/conversations/:id/messages', ctrl.getConversationMessages);

// Agent & Admin support console endpoints
router.get('/conversations', authorize('agent', 'admin'), ctrl.listSupportConversations);
router.post('/conversations/:id/assign', authorize('agent', 'admin'), ctrl.assignConversation);
router.post('/conversations/:id/reply', authorize('agent', 'admin'), ctrl.replyToConversation);
router.post('/conversations/:id/close', authorize('agent', 'admin'), ctrl.closeConversation);
router.get('/agents', authorize('agent', 'admin'), ctrl.listAgents);
router.get('/tickets', authorize('agent', 'admin'), ctrl.listAllTickets);
router.put('/tickets/:id', authorize('agent', 'admin'), ctrl.updateTicket);

module.exports = router;
