const { Conversation, Message, SupportTicket, Order, User } = require('../models');
const { generateCode } = require('../utils/helpers');
const { ForbiddenError, NotFoundError } = require('../utils/errors');

async function getOrCreateConversation({ customerId, conversationId = null, title = 'Shopping Assistant Chat' }) {
  if (conversationId) {
    const conv = await Conversation.findById(conversationId).populate('assignedAgent', 'name email role isOnline');
    if (!conv) throw new NotFoundError('Conversation not found');
    if (String(conv.customer) !== String(customerId)) {
      throw new ForbiddenError('You do not have access to this conversation');
    }
    return conv;
  }

  const existingOpen = await Conversation.findOne({
    customer: customerId,
    status: { $in: ['open', 'waiting_for_agent', 'assigned'] },
  })
    .populate('assignedAgent', 'name email role isOnline')
    .sort({ updatedAt: -1 });

  if (existingOpen) return existingOpen;

  return Conversation.create({
    customer: customerId,
    title,
    mode: 'ai',
    status: 'open',
  });
}

async function assertConversationAccess(conversationId, user) {
  const conv = await Conversation.findById(conversationId)
    .populate('customer', 'name email role avatar isOnline')
    .populate('assignedAgent', 'name email role avatar isOnline');
  if (!conv) throw new NotFoundError('Conversation not found');

  const isOwner = String(conv.customer._id || conv.customer) === String(user._id);
  const isAdmin = user.role === 'admin';
  const isAgent = user.role === 'agent';
  const isAssignedAgent = conv.assignedAgent && String(conv.assignedAgent._id || conv.assignedAgent) === String(user._id);

  // Customers can only see their own conversations.
  // Agents can see unassigned waiting queues or their assigned conversations.
  // Admins can see all.
  if (user.role === 'customer' && !isOwner) {
    throw new ForbiddenError('Unauthorized access to conversation');
  }
  if (isAgent && !isAssignedAgent && conv.status !== 'waiting_for_agent' && conv.mode !== 'human_requested') {
    if (conv.assignedAgent) {
      throw new ForbiddenError('This conversation is assigned to another support agent');
    }
  }
  if (!isOwner && !isAdmin && !isAgent) {
    throw new ForbiddenError('Unauthorized access to conversation');
  }

  return conv;
}

async function createSupportTicket({ userId, subject, description, category = 'other', priority = 'normal', orderNumber = null, orderId = null, conversationId = null }) {
  let resolvedOrderId = orderId || null;
  if (!resolvedOrderId && orderNumber) {
    const ord = await Order.findOne({ orderNumber: String(orderNumber).toUpperCase().trim(), user: userId });
    if (ord) resolvedOrderId = ord._id;
  }

  const ticket = await SupportTicket.create({
    ticketNumber: generateCode('TKT'),
    user: userId,
    order: resolvedOrderId,
    conversation: conversationId || null,
    subject,
    description,
    category,
    priority,
    status: 'open',
  });

  return ticket;
}

async function triggerHumanHandoff({ conversationId, customerId, reason = 'Customer requested human support' }) {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw new NotFoundError('Conversation not found');
  if (customerId && String(conv.customer) !== String(customerId)) {
    throw new ForbiddenError('Unauthorized handoff attempt');
  }

  conv.mode = 'human_requested';
  conv.status = 'waiting_for_agent';
  conv.handoffReason = reason;
  conv.handoffAt = new Date();
  conv.priority = /urgent|refund|fraud|charged|broken|missing/i.test(reason) ? 'high' : 'normal';
  conv.unreadByAgent = (conv.unreadByAgent || 0) + 1;

  // Pick online agent if available? Leave in queue so any agent can claim,
  // but include online agent count for truthful status messaging.
  const onlineAgents = await User.countDocuments({ role: { $in: ['agent', 'admin'] }, isActive: true, isOnline: true });

  const sysMsg = await Message.create({
    conversation: conv._id,
    senderRole: 'system',
    senderName: 'System',
    content:
      onlineAgents > 0
        ? `Your conversation has been transferred to our human support queue. ${onlineAgents} support specialist(s) are currently online. An agent will join shortly — the AI assistant has stepped back.`
        : 'Your conversation has been queued for human support. Our team is currently offline, so the next available specialist will reply as soon as they come online. The AI assistant has stepped back.',
  });

  conv.lastMessageAt = sysMsg.createdAt;
  conv.lastMessagePreview = sysMsg.content.slice(0, 120);
  await conv.save();

  return { conversation: conv, systemMessage: sysMsg, onlineAgents };
}

async function assignAgent({ conversationId, agentId }) {
  const agent = await User.findById(agentId);
  if (!agent || !['agent', 'admin'].includes(agent.role)) {
    throw new NotFoundError('Valid support agent not found');
  }

  const conv = await Conversation.findById(conversationId);
  if (!conv) throw new NotFoundError('Conversation not found');

  conv.assignedAgent = agent._id;
  conv.mode = 'human';
  conv.status = 'assigned';
  conv.unreadByAgent = 0;

  const sysMsg = await Message.create({
    conversation: conv._id,
    senderRole: 'system',
    senderName: 'System',
    content: `${agent.name} (${agent.role === 'admin' ? 'Support Lead' : 'Support Agent'}) joined the conversation.`,
  });

  conv.lastMessageAt = sysMsg.createdAt;
  conv.lastMessagePreview = sysMsg.content.slice(0, 120);
  await conv.save();

  const populated = await Conversation.findById(conv._id)
    .populate('customer', 'name email role isOnline')
    .populate('assignedAgent', 'name email role isOnline');

  return { conversation: populated, systemMessage: sysMsg };
}

async function closeConversation({ conversationId, closedBy, reason = '' }) {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw new NotFoundError('Conversation not found');

  conv.mode = 'closed';
  conv.status = 'closed';
  conv.closedAt = new Date();
  conv.closedBy = closedBy;

  const sysMsg = await Message.create({
    conversation: conv._id,
    senderRole: 'system',
    senderName: 'System',
    content: `This conversation has been closed.${reason ? ` Note: ${reason}` : ''}`,
  });

  conv.lastMessageAt = sysMsg.createdAt;
  conv.lastMessagePreview = sysMsg.content.slice(0, 120);
  await conv.save();

  return { conversation: conv, systemMessage: sysMsg };
}

module.exports = {
  getOrCreateConversation,
  assertConversationAccess,
  createSupportTicket,
  triggerHumanHandoff,
  assignAgent,
  closeConversation,
};
