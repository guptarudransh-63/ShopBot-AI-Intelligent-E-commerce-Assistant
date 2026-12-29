const mongoose = require('mongoose');

const toolCallSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    args: { type: mongoose.Schema.Types.Mixed, default: {} },
    resultSummary: { type: String, default: '' },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    senderRole: {
      type: String,
      enum: ['customer', 'ai', 'agent', 'system'],
      required: true,
    },
    senderName: { type: String, default: '' },
    content: { type: String, required: true, trim: true, maxlength: 8000 },
    toolCalls: { type: [toolCallSchema], default: [] },
    productCards: { type: [mongoose.Schema.Types.Mixed], default: [] },
    comparisonTable: { type: mongoose.Schema.Types.Mixed, default: null },
    orderCard: { type: mongoose.Schema.Types.Mixed, default: null },
    cartSummary: { type: mongoose.Schema.Types.Mixed, default: null },
    ticketCard: { type: mongoose.Schema.Types.Mixed, default: null },
    aiMeta: {
      provider: { type: String, enum: ['gemini', 'deterministic_fallback', null], default: null },
      model: { type: String, default: null },
      isFallback: { type: Boolean, default: false },
      latencyMs: { type: Number, default: 0 },
    },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

messageSchema.index({ conversation: 1, createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
