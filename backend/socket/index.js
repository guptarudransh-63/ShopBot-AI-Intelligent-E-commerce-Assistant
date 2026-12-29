const { Server } = require('socket.io');
const { verifyAccessToken } = require('../utils/jwt');
const { User, Conversation, Message } = require('../models');
const { assertConversationAccess } = require('../services/supportService');
const env = require('../config/env');

let ioInstance = null;

function initSocket(httpServer) {
  const allowedOrigins = env.clientUrl
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || !env.isProd) {
          return callback(null, true);
        }
        return callback(new Error('CORS origin not allowed'));
      },
      credentials: true,
    },
    pingTimeout: 30000,
    pingInterval: 25000,
  });

  // Strict JWT authentication middleware on Socket.IO handshake
  io.use(async (socket, next) => {
    try {
      const authToken = socket.handshake.auth?.token;
      const headerAuth = socket.handshake.headers?.authorization || '';
      const token = authToken || (headerAuth.startsWith('Bearer ') ? headerAuth.slice(7).trim() : null);

      if (!token) {
        return next(new Error('AUTHENTICATION_REQUIRED'));
      }

      const payload = verifyAccessToken(token);
      const user = await User.findById(payload.sub);
      if (!user || !user.isActive) {
        return next(new Error('UNAUTHORIZED_USER'));
      }

      socket.user = {
        _id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      };
      next();
    } catch {
      next(new Error('INVALID_TOKEN'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.user;

    // Personal room for direct alerts
    socket.join(`user:${user._id}`);

    // Support queue room ONLY for agents and admins
    if (['agent', 'admin'].includes(user.role)) {
      socket.join('support:agents');
    }

    // Update online presence
    try {
      await User.findByIdAndUpdate(user._id, { $set: { isOnline: true, lastSeenAt: new Date() } });
      io.emit('presence:update', { userId: user._id, role: user.role, isOnline: true });
    } catch {
      // Ignore transient presence errors
    }

    // Join authorized conversation room
    socket.on('conversation:join', async ({ conversationId } = {}, callback) => {
      try {
        if (!conversationId) throw new Error('conversationId is required');
        await assertConversationAccess(conversationId, user);
        socket.join(`conv:${conversationId}`);
        if (typeof callback === 'function') callback({ ok: true, conversationId });
      } catch (err) {
        if (typeof callback === 'function') callback({ ok: false, error: err.message });
      }
    });

    socket.on('conversation:leave', ({ conversationId } = {}) => {
      if (conversationId) socket.leave(`conv:${conversationId}`);
    });

    // Real-time typing indicators
    socket.on('typing:start', async ({ conversationId } = {}) => {
      try {
        if (!conversationId) return;
        await assertConversationAccess(conversationId, user);
        socket.to(`conv:${conversationId}`).emit('typing:update', {
          conversationId,
          userId: user._id,
          name: user.name,
          role: user.role,
          isTyping: true,
        });
      } catch {
        // Ignore unauthorized typing events
      }
    });

    socket.on('typing:stop', async ({ conversationId } = {}) => {
      try {
        if (!conversationId) return;
        socket.to(`conv:${conversationId}`).emit('typing:update', {
          conversationId,
          userId: user._id,
          name: user.name,
          role: user.role,
          isTyping: false,
        });
      } catch {
        // Ignore
      }
    });

    // Real-time message send for human support mode
    socket.on('message:send', async ({ conversationId, content } = {}, callback) => {
      try {
        const clean = String(content || '').trim();
        if (!conversationId || !clean) {
          throw new Error('conversationId and message content are required');
        }
        if (clean.length > 4000) {
          throw new Error('Message too long (max 4000 characters)');
        }

        const conv = await assertConversationAccess(conversationId, user);
        if (conv.status === 'closed' || conv.mode === 'closed') {
          throw new Error('This conversation is closed');
        }

        const msg = await Message.create({
          conversation: conv._id,
          sender: user._id,
          senderRole: user.role === 'customer' ? 'customer' : 'agent',
          senderName: user.name,
          content: clean,
          readBy: [user._id],
        });

        conv.lastMessageAt = msg.createdAt;
        conv.lastMessagePreview = clean.slice(0, 120);
        if (user.role === 'customer') {
          conv.unreadByAgent = (conv.unreadByAgent || 0) + 1;
        } else {
          conv.unreadByCustomer = (conv.unreadByCustomer || 0) + 1;
          if (!conv.assignedAgent) {
            conv.assignedAgent = user._id;
            conv.mode = 'human';
            conv.status = 'assigned';
          }
        }
        await conv.save();

        io.to(`conv:${conversationId}`).emit('message:new', msg);
        if (user.role === 'customer') {
          io.to('support:agents').emit('support:conversation_updated', {
            conversationId: String(conv._id),
            status: conv.status,
            mode: conv.mode,
            lastMessagePreview: conv.lastMessagePreview,
            lastMessageAt: conv.lastMessageAt,
            unreadByAgent: conv.unreadByAgent,
          });
        } else {
          io.to(`user:${String(conv.customer._id || conv.customer)}`).emit('support:conversation_updated', {
            conversationId: String(conv._id),
            status: conv.status,
            mode: conv.mode,
            lastMessagePreview: conv.lastMessagePreview,
            lastMessageAt: conv.lastMessageAt,
          });
        }

        if (typeof callback === 'function') callback({ ok: true, message: msg });
      } catch (err) {
        if (typeof callback === 'function') callback({ ok: false, error: err.message });
      }
    });

    socket.on('disconnect', async () => {
      try {
        const sockets = await io.in(`user:${user._id}`).fetchSockets();
        if (sockets.length === 0) {
          await User.findByIdAndUpdate(user._id, { $set: { isOnline: false, lastSeenAt: new Date() } });
          io.emit('presence:update', { userId: user._id, role: user.role, isOnline: false });
        }
      } catch {
        // Ignore disconnect errors
      }
    });
  });

  ioInstance = io;
  return io;
}

function getIO() {
  return ioInstance;
}

function emitSupportHandoff({ conversation, systemMessage, onlineAgents }) {
  if (!ioInstance) return;
  const convId = String(conversation._id);
  ioInstance.to(`conv:${convId}`).emit('message:new', systemMessage);
  ioInstance.to(`conv:${convId}`).emit('support:handoff', {
    conversationId: convId,
    mode: conversation.mode,
    status: conversation.status,
    handoffReason: conversation.handoffReason,
    onlineAgents,
  });
  ioInstance.to('support:agents').emit('support:new_request', {
    conversationId: convId,
    customerId: String(conversation.customer),
    reason: conversation.handoffReason,
    priority: conversation.priority,
    createdAt: conversation.handoffAt || new Date(),
  });
}

function emitSupportAssigned({ conversation, systemMessage }) {
  if (!ioInstance) return;
  const convId = String(conversation._id);
  ioInstance.to(`conv:${convId}`).emit('message:new', systemMessage);
  ioInstance.to(`conv:${convId}`).emit('support:assigned', {
    conversationId: convId,
    assignedAgent: conversation.assignedAgent,
    mode: conversation.mode,
    status: conversation.status,
  });
  ioInstance.to('support:agents').emit('support:conversation_updated', {
    conversationId: convId,
    status: conversation.status,
    mode: conversation.mode,
    assignedAgent: conversation.assignedAgent,
  });
}

function emitSupportClosed({ conversation, systemMessage }) {
  if (!ioInstance) return;
  const convId = String(conversation._id);
  ioInstance.to(`conv:${convId}`).emit('message:new', systemMessage);
  ioInstance.to(`conv:${convId}`).emit('support:closed', {
    conversationId: convId,
    status: conversation.status,
    mode: conversation.mode,
  });
  ioInstance.to('support:agents').emit('support:conversation_updated', {
    conversationId: convId,
    status: conversation.status,
    mode: conversation.mode,
  });
}

async function emitNewMessageToConversation(conversationId, message) {
  if (!ioInstance) return;
  ioInstance.to(`conv:${String(conversationId)}`).emit('message:new', message);
}

module.exports = {
  initSocket,
  getIO,
  emitSupportHandoff,
  emitSupportAssigned,
  emitSupportClosed,
  emitNewMessageToConversation,
};
