import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { chatApi, supportApi } from '../api/client';
import { useAuth } from './AuthContext';
import { useSocket } from './SocketContext';
import { useCart } from './CartContext';

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const { socket } = useSocket();
  const { fetchCart } = useCart();

  const [isOpen, setIsOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState({ provider: 'deterministic_fallback', isFallback: true });
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [sending, setSending] = useState(false);
  const [typingUser, setTypingUser] = useState(null);

  useEffect(() => {
    chatApi.status().then(setAiStatus).catch(() => {});
  }, []);

  const loadActiveConversation = useCallback(async () => {
    if (!isAuthenticated) {
      setConversation(null);
      setMessages([]);
      return;
    }
    try {
      const data = await chatApi.active();
      setConversation(data.conversation);
      setMessages(data.messages || []);
    } catch {
      // Ignore load errors
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadActiveConversation();
  }, [loadActiveConversation]);

  // Join Socket.IO conversation room for real-time updates & human support
  useEffect(() => {
    if (!socket || !conversation?._id) return undefined;
    const convId = conversation._id;
    socket.emit('conversation:join', { conversationId: convId });

    const onNewMessage = (msg) => {
      if (String(msg.conversation) !== String(convId)) return;
      setMessages((prev) => {
        if (prev.some((m) => String(m._id) === String(msg._id))) return prev;
        return [...prev, msg];
      });
    };

    const onTyping = (payload) => {
      if (payload.conversationId !== convId || payload.userId === user?._id) return;
      setTypingUser(payload.isTyping ? payload : null);
    };

    const onHandoff = (payload) => {
      if (payload.conversationId !== convId) return;
      setConversation((prev) => (prev ? { ...prev, mode: payload.mode, status: payload.status } : prev));
    };

    const onAssigned = (payload) => {
      if (payload.conversationId !== convId) return;
      setConversation((prev) =>
        prev ? { ...prev, mode: payload.mode, status: payload.status, assignedAgent: payload.assignedAgent } : prev
      );
    };

    const onClosed = (payload) => {
      if (payload.conversationId !== convId) return;
      setConversation((prev) => (prev ? { ...prev, mode: 'closed', status: 'closed' } : prev));
    };

    socket.on('message:new', onNewMessage);
    socket.on('typing:update', onTyping);
    socket.on('support:handoff', onHandoff);
    socket.on('support:assigned', onAssigned);
    socket.on('support:closed', onClosed);

    return () => {
      socket.emit('conversation:leave', { conversationId: convId });
      socket.off('message:new', onNewMessage);
      socket.off('typing:update', onTyping);
      socket.off('support:handoff', onHandoff);
      socket.off('support:assigned', onAssigned);
      socket.off('support:closed', onClosed);
    };
  }, [socket, conversation?._id, user?._id]);

  const sendMessage = useCallback(
    async (text) => {
      const clean = String(text || '').trim();
      if (!clean || !isAuthenticated) return null;
      setSending(true);
      try {
        const res = await chatApi.sendMessage({
          conversationId: conversation?._id,
          message: clean,
        });
        setConversation(res.conversation);
        setMessages((prev) => {
          const next = [...prev];
          for (const candidate of [res.customerMessage, res.assistantMessage]) {
            if (candidate && !next.some((m) => String(m._id) === String(candidate._id))) {
              next.push(candidate);
            }
          }
          return next;
        });
        // Sync navbar cart badge if AI invoked add_to_cart
        if (res.assistantMessage?.cartSummary) {
          fetchCart();
        }
        return res;
      } finally {
        setSending(false);
      }
    },
    [conversation?._id, isAuthenticated, fetchCart]
  );

  const requestHumanSupport = useCallback(
    async (reason = 'Customer requested live human assistance') => {
      if (!conversation?._id) return null;
      const res = await supportApi.requestHandoff({ conversationId: conversation._id, reason });
      setConversation(res.conversation);
      if (res.systemMessage) {
        setMessages((prev) =>
          prev.some((m) => String(m._id) === String(res.systemMessage._id)) ? prev : [...prev, res.systemMessage]
        );
      }
      return res;
    },
    [conversation?._id]
  );

  const startNewChat = useCallback(async () => {
    const res = await chatApi.newConversation('New Shopping Chat');
    setConversation(res.conversation);
    setMessages([]);
    return res.conversation;
  }, []);

  return (
    <ChatContext.Provider
      value={{
        isOpen,
        setIsOpen,
        aiStatus,
        conversation,
        messages,
        sending,
        typingUser,
        sendMessage,
        requestHumanSupport,
        startNewChat,
        reloadConversation: loadActiveConversation,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used within ChatProvider');
  return ctx;
}
