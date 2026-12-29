const { Conversation, Message, SupportTicket, User } = require('../models');
const supportService = require('../services/supportService');
const { emitSupportHandoff, emitSupportAssigned, emitSupportClosed, emitNewMessageToConversation } = require('../socket');
const { asyncHandler } = require('../utils/helpers');
const { logAudit } = require('../utils/audit');
const { ForbiddenError, NotFoundError } = require('../utils/errors');

const requestHandoff = asyncHandler(async (req, res) => {
  const { conversationId, reason } = req.body;
  const result = await supportService.triggerHumanHandoff({
    conversationId,
    customerId: req.user._id,
    reason: reason || 'Customer requested human support',
  });
  emitSupportHandoff(result);
  await logAudit({
    req,
    action: 'SUPPORT_HANDOFF_REQUESTED',
    resourceType: 'Conversation',
    resourceId: conversationId,
    details: { reason },
  });
  res.json({ success: true, data: result });
});

const getConversationMessages = asyncHandler(async (req, res) => {
  const conv = await supportService.assertConversationAccess(req.params.id, req.user);
  const messages = await Message.find({ conversation: conv._id }).sort({ createdAt: 1 }).limit(200);
  if (req.user.role === 'customer' && conv.unreadByCustomer > 0) {
    conv.unreadByCustomer = 0;
    await conv.save();
  } else if (['agent', 'admin'].includes(req.user.role) && conv.unreadByAgent > 0) {
    conv.unreadByAgent = 0;
    await conv.save();
  }
  res.json({ success: true, data: { conversation: conv, messages } });
});

const listSupportConversations = asyncHandler(async (req, res) => {
  const { status, scope } = req.query;
  const filter = {};

  if (req.user.role === 'agent' && scope === 'mine') {
    filter.assignedAgent = req.user._id;
  } else if (req.user.role === 'agent') {
    filter.$or = [
      { assignedAgent: req.user._id },
      { status: 'waiting_for_agent' },
      { mode: 'human_requested' },
    ];
  }

  if (status) filter.status = status;

  const conversations = await Conversation.find(filter)
    .populate('customer', 'name email role isOnline')
    .populate('assignedAgent', 'name email role isOnline')
    .sort({ lastMessageAt: -1 })
    .limit(100);

  res.json({ success: true, data: { conversations } });
});

const assignConversation = asyncHandler(async (req, res) => {
  const targetAgentId = req.user.role === 'admin' && req.body.agentId ? req.body.agentId : req.user._id;
  const result = await supportService.assignAgent({
    conversationId: req.params.id,
    agentId: targetAgentId,
  });
  emitSupportAssigned(result);
  await logAudit({
    req,
    action: 'CONVERSATION_ASSIGNED',
    resourceType: 'Conversation',
    resourceId: req.params.id,
    details: { agentId: String(targetAgentId) },
  });
  res.json({ success: true, data: result });
});

const replyToConversation = asyncHandler(async (req, res) => {
  const conv = await supportService.assertConversationAccess(req.params.id, req.user);
  const content = String(req.body.content || '').trim();
  if (!content) {
    throw new ForbiddenError('Reply content cannot be empty');
  }

  const msg = await Message.create({
    conversation: conv._id,
    sender: req.user._id,
    senderRole: 'agent',
    senderName: req.user.name,
    content,
    readBy: [req.user._id],
  });

  if (!conv.assignedAgent) {
    conv.assignedAgent = req.user._id;
  }
  conv.mode = 'human';
  conv.status = 'assigned';
  conv.lastMessageAt = msg.createdAt;
  conv.lastMessagePreview = content.slice(0, 120);
  conv.unreadByCustomer = (conv.unreadByCustomer || 0) + 1;
  conv.unreadByAgent = 0;
  await conv.save();

  await emitNewMessageToConversation(conv._id, msg);
  res.status(201).json({ success: true, data: { message: msg, conversation: conv } });
});

const closeConversation = asyncHandler(async (req, res) => {
  const result = await supportService.closeConversation({
    conversationId: req.params.id,
    closedBy: req.user._id,
    reason: req.body?.reason || '',
  });
  emitSupportClosed(result);
  await logAudit({
    req,
    action: 'CONVERSATION_CLOSED',
    resourceType: 'Conversation',
    resourceId: req.params.id,
  });
  res.json({ success: true, data: result });
});

const listAgents = asyncHandler(async (_req, res) => {
  const agents = await User.find({ role: { $in: ['agent', 'admin'] }, isActive: true }).select(
    'name email role isOnline lastSeenAt'
  );
  res.json({ success: true, data: { agents } });
});

const createTicket = asyncHandler(async (req, res) => {
  const ticket = await supportService.createSupportTicket({
    userId: req.user._id,
    ...req.body,
  });
  res.status(201).json({ success: true, data: { ticket } });
});

const listMyTickets = asyncHandler(async (req, res) => {
  const tickets = await SupportTicket.find({ user: req.user._id })
    .populate('order', 'orderNumber status')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: { tickets } });
});

const listAllTickets = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const tickets = await SupportTicket.find(filter)
    .populate('user', 'name email')
    .populate('order', 'orderNumber status totalAmount')
    .populate('assignedAgent', 'name email')
    .sort({ createdAt: -1 })
    .limit(100);
  res.json({ success: true, data: { tickets } });
});

const updateTicket = asyncHandler(async (req, res) => {
  const updates = {};
  if (req.body.status) updates.status = req.body.status;
  if (req.body.priority) updates.priority = req.body.priority;
  if (req.body.assignedAgent) updates.assignedAgent = req.body.assignedAgent;
  if (req.body.resolutionNote !== undefined) updates.resolutionNote = req.body.resolutionNote;
  const ticket = await SupportTicket.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
  if (!ticket) throw new NotFoundError('Support ticket not found');
  res.json({ success: true, data: { ticket } });
});

module.exports = {
  requestHandoff,
  getConversationMessages,
  listSupportConversations,
  assignConversation,
  replyToConversation,
  closeConversation,
  listAgents,
  createTicket,
  listMyTickets,
  listAllTickets,
  updateTicket,
};
