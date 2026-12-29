import { useEffect, useRef, useState } from 'react';
import { Headset, Send, CheckCircle2, UserPlus, Wifi, WifiOff, Ticket } from 'lucide-react';
import { supportApi } from '../api/client';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import { ChatMessageView } from '../components/FloatingChatWidget';
import { formatDateTime, getStatusBadgeClass } from '../utils/format';

export function SupportConsolePage() {
  const { socket, connected } = useSocket();
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [tab, setTab] = useState('chats');
  const endRef = useRef(null);

  const loadConversations = () => {
    supportApi.conversations().then(setConversations).catch(() => {});
  };

  const loadTickets = () => {
    supportApi.allTickets().then(setTickets).catch(() => {});
  };

  useEffect(() => {
    loadConversations();
    loadTickets();
  }, []);

  const openConversation = async (conv) => {
    setSelected(conv);
    const data = await supportApi.messages(conv._id);
    setSelected(data.conversation);
    setMessages(data.messages || []);
    if (socket) {
      socket.emit('conversation:join', { conversationId: conv._id });
    }
  };

  useEffect(() => {
    if (!socket) return undefined;
    const onNewReq = () => loadConversations();
    const onUpdated = () => loadConversations();
    const onMessage = (msg) => {
      if (selected && String(msg.conversation) === String(selected._id)) {
        setMessages((prev) => (prev.some((m) => String(m._id) === String(msg._id)) ? prev : [...prev, msg]));
      }
      loadConversations();
    };

    socket.on('support:new_request', onNewReq);
    socket.on('support:conversation_updated', onUpdated);
    socket.on('message:new', onMessage);
    return () => {
      socket.off('support:new_request', onNewReq);
      socket.off('support:conversation_updated', onUpdated);
      socket.off('message:new', onMessage);
    };
  }, [socket, selected]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleAssignToMe = async () => {
    if (!selected) return;
    const res = await supportApi.assign(selected._id, user._id);
    setSelected(res.conversation);
    loadConversations();
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    const text = reply;
    setReply('');
    await supportApi.reply(selected._id, text);
  };

  const handleClose = async () => {
    if (!selected) return;
    const res = await supportApi.close(selected._id, 'Resolved by support specialist');
    setSelected(res.conversation);
    loadConversations();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            <Headset className="h-6 w-6 text-brand-600" /> Live Support Console
          </h1>
          <p className="text-sm text-slate-500">Manage AI-escalated chats and customer tickets in real time.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`badge ${connected ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
            {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {connected ? 'Socket Live' : 'Reconnecting'}
          </span>
          <button type="button" onClick={() => setTab('chats')} className={tab === 'chats' ? 'btn-primary py-1.5 text-xs' : 'btn-secondary py-1.5 text-xs'}>
            Chats ({conversations.length})
          </button>
          <button type="button" onClick={() => setTab('tickets')} className={tab === 'tickets' ? 'btn-primary py-1.5 text-xs' : 'btn-secondary py-1.5 text-xs'}>
            <Ticket className="h-3.5 w-3.5" /> Tickets ({tickets.length})
          </button>
        </div>
      </div>

      {tab === 'chats' ? (
        <div className="grid h-[70vh] min-h-[500px] gap-4 lg:grid-cols-12">
          {/* Queue */}
          <div className="card flex flex-col overflow-hidden lg:col-span-4">
            <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800">
              Conversations Queue
            </div>
            <div className="flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {conversations.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-400">No active support conversations.</p>
              ) : (
                conversations.map((c) => (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => openConversation(c)}
                    className={`block w-full px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      selected?._id === c._id ? 'bg-brand-50/70 dark:bg-brand-950/40' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {c.customer?.name || 'Customer'}
                      </span>
                      <span className={`badge ${getStatusBadgeClass(c.status)}`}>
                        {c.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{c.lastMessagePreview || c.title}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(c.lastMessageAt)}</p>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Chat Area */}
          <div className="card flex flex-col overflow-hidden lg:col-span-8">
            {!selected ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                Select a conversation from the queue to respond
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3 dark:border-slate-800">
                  <div>
                    <h2 className="font-semibold text-slate-900 dark:text-white">{selected.customer?.name}</h2>
                    <p className="text-xs text-slate-400">{selected.customer?.email} • Mode: {selected.mode}</p>
                  </div>
                  <div className="flex gap-2">
                    {selected.status !== 'closed' && (!selected.assignedAgent || String(selected.assignedAgent._id || selected.assignedAgent) !== String(user._id)) && (
                      <button type="button" onClick={handleAssignToMe} className="btn-secondary py-1.5 text-xs">
                        <UserPlus className="h-3.5 w-3.5" /> Claim Chat
                      </button>
                    )}
                    {selected.status !== 'closed' && (
                      <button type="button" onClick={handleClose} className="btn-secondary py-1.5 text-xs text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Close
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 dark:bg-slate-950">
                  {messages.map((msg) => <ChatMessageView key={msg._id} msg={msg} />)}
                  <div ref={endRef} />
                </div>

                {selected.status !== 'closed' && (
                  <form onSubmit={handleSendReply} className="flex gap-2 border-t border-slate-100 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                    <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply as support specialist..." className="input flex-1" />
                    <button type="submit" disabled={!reply.trim()} className="btn-primary">
                      <Send className="h-4 w-4" /> Send
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3">Ticket</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {tickets.map((t) => (
                  <tr key={t._id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold">{t.ticketNumber}</td>
                    <td className="px-4 py-3 text-xs">{t.user?.email}</td>
                    <td className="px-4 py-3 font-medium">{t.subject}</td>
                    <td className="px-4 py-3 uppercase text-xs font-semibold">{t.priority}</td>
                    <td className="px-4 py-3">
                      <select
                        value={t.status}
                        onChange={async (e) => {
                          await supportApi.updateTicket(t._id, { status: e.target.value });
                          loadTickets();
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="waiting_customer">Waiting Customer</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
