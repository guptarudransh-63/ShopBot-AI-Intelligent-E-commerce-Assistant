const { Conversation, Message } = require('../models');
const { generateAssistantReply, isGeminiConfigured } = require('../ai/assistant');
const supportService = require('../services/supportService');
const { emitSupportHandoff, emitNewMessageToConversation } = require('../socket');
const { asyncHandler } = require('../utils/helpers');

const getAiStatus = asyncHandler(async (_req, res) => {
  const configured = isGeminiConfigured();
  res.json({
    success: true,
    data: {
      provider: configured ? 'gemini' : 'deterministic_fallback',
      isFallback: !configured,
      message: configured
        ? 'Live Gemini AI function calling enabled'
        : 'Running in Deterministic Fallback Mode (GEMINI_API_KEY not configured). All shopping tools execute against live MongoDB.',
    },
  });
});

const getMyConversations = asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({ customer: req.user._id })
    .populate('assignedAgent', 'name email role isOnline')
    .sort({ lastMessageAt: -1 })
    .limit(20);
  res.json({ success: true, data: { conversations } });
});

const getOrCreateActiveConversation = asyncHandler(async (req, res) => {
  const conv = await supportService.getOrCreateConversation({ customerId: req.user._id });
  const messages = await Message.find({ conversation: conv._id }).sort({ createdAt: 1 }).limit(100);
  res.json({ success: true, data: { conversation: conv, messages } });
});

const startNewConversation = asyncHandler(async (req, res) => {
  const conv = await Conversation.create({
    customer: req.user._id,
    title: req.body?.title || 'New Shopping Chat',
    mode: 'ai',
    status: 'open',
    aiProvider: isGeminiConfigured() ? 'gemini' : 'deterministic_fallback',
  });
  res.status(201).json({ success: true, data: { conversation: conv, messages: [] } });
});

const sendMessage = asyncHandler(async (req, res) => {
  const { conversationId, message } = req.body;
  const conv = await supportService.getOrCreateConversation({
    customerId: req.user._id,
    conversationId: conversationId || null,
    title: message.slice(0, 60),
  });

  if (conv.status === 'closed' || conv.mode === 'closed') {
    const fresh = await Conversation.create({
      customer: req.user._id,
      title: message.slice(0, 60),
      mode: 'ai',
      status: 'open',
      aiProvider: isGeminiConfigured() ? 'gemini' : 'deterministic_fallback',
    });
    return handleChatTurn({ conv: fresh, user: req.user, message, res });
  }

  return handleChatTurn({ conv, user: req.user, message, res });
});

async function handleChatTurn({ conv, user, message, res }) {
  const customerMsg = await Message.create({
    conversation: conv._id,
    sender: user._id,
    senderRole: 'customer',
    senderName: user.name,
    content: message,
    readBy: [user._id],
  });

  conv.lastMessageAt = customerMsg.createdAt;
  conv.lastMessagePreview = message.slice(0, 120);
  if (conv.title === 'Shopping Assistant Chat' || conv.title === 'New Shopping Chat') {
    conv.title = message.slice(0, 60);
  }
  await conv.save();
  await emitNewMessageToConversation(conv._id, customerMsg);

  // IMPORTANT: Once handed off to human support, AI MUST stop replying or pretending to be human!
  if (conv.mode === 'human_requested' || conv.mode === 'human') {
    conv.unreadByAgent = (conv.unreadByAgent || 0) + 1;
    await conv.save();
    return res.json({
      success: true,
      data: {
        conversation: conv,
        customerMessage: customerMsg,
        assistantMessage: null,
        awaitingHuman: true,
      },
    });
  }

  // Fetch recent history & last mentioned product for context
  const history = await Message.find({ conversation: conv._id })
    .sort({ createdAt: -1 })
    .limit(15)
    .then((rows) => rows.reverse());

  const lastWithProduct = [...history].reverse().find((m) => m.productCards && m.productCards.length > 0);
  const lastProductId = lastWithProduct?.productCards?.[0]?._id || null;

  let handoffEvent = null;
  const reply = await generateAssistantReply({
    message,
    history: history.slice(0, -1), // Exclude the customerMsg we just saved
    context: {
      user,
      conversationId: conv._id,
      lastProductId,
      onHandoff: async (handoffData) => {
        handoffEvent = handoffData;
      },
    },
  });

  const aiMsg = await Message.create({
    conversation: conv._id,
    senderRole: 'ai',
    senderName: 'ShopBot AI',
    content: reply.content,
    toolCalls: reply.toolCalls || [],
    productCards: reply.uiPayload?.productCards || [],
    comparisonTable: reply.uiPayload?.comparisonTable || null,
    orderCard: reply.uiPayload?.orderCard || null,
    cartSummary: reply.uiPayload?.cartSummary || null,
    ticketCard: reply.uiPayload?.ticketCard || null,
    aiMeta: reply.aiMeta,
  });

  // Reload conversation in case handoff mutated status/mode
  const updatedConv = await Conversation.findById(conv._id).populate('assignedAgent', 'name email role isOnline');
  updatedConv.aiProvider = reply.aiMeta.provider;
  updatedConv.lastMessageAt = aiMsg.createdAt;
  updatedConv.lastMessagePreview = aiMsg.content.slice(0, 120);
  await updatedConv.save();

  await emitNewMessageToConversation(updatedConv._id, aiMsg);
  if (handoffEvent) {
    emitSupportHandoff(handoffEvent);
  }

  return res.json({
    success: true,
    data: {
      conversation: updatedConv,
      customerMessage: customerMsg,
      assistantMessage: aiMsg,
      awaitingHuman: updatedConv.mode === 'human_requested' || updatedConv.mode === 'human',
    },
  });
}

module.exports = {
  getAiStatus,
  getMyConversations,
  getOrCreateActiveConversation,
  startNewConversation,
  sendMessage,
};
