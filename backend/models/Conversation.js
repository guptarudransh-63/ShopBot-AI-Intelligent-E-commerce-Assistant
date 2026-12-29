const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedAgent: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    title: { type: String, trim: true, default: 'Shopping Assistant Chat', maxlength: 140 },
    mode: {
      type: String,
      enum: ['ai', 'human_requested', 'human', 'closed'],
      default: 'ai',
      index: true,
    },
    status: {
      type: String,
      enum: ['open', 'waiting_for_agent', 'assigned', 'resolved', 'closed'],
      default: 'open',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'normal', 'high'],
      default: 'normal',
    },
    handoffReason: { type: String, default: '' },
    handoffAt: { type: Date, default: null },
    aiProvider: {
      type: String,
      enum: ['gemini', 'deterministic_fallback'],
      default: 'deterministic_fallback',
    },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastMessagePreview: { type: String, default: '' },
    unreadByAgent: { type: Number, default: 0 },
    unreadByCustomer: { type: Number, default: 0 },
    closedAt: { type: Date, default: null },
    closedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

conversationSchema.index({ status: 1, lastMessageAt: -1 });
conversationSchema.index({ customer: 1, updatedAt: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);
