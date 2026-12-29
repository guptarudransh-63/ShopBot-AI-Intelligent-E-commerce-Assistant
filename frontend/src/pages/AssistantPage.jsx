import { useEffect, useRef, useState } from 'react';
import { Sparkles, Send, Headset, RotateCcw, Loader2, Cpu } from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { ChatMessageView } from '../components/FloatingChatWidget';

const SUGGESTIONS = [
  'Find wireless headphones under ₹3,000',
  'Recommend a laptop for programming',
  'Compare Nova X Pro 5G and PixelEdge Ultra 5G',
  'Which products are currently in stock?',
  'Show me the best-selling products',
  'Track my recent order',
  'Help me with a return',
];

export function AssistantPage() {
  const {
    aiStatus,
    conversation,
    messages,
    sending,
    typingUser,
    sendMessage,
    requestHumanSupport,
    startNewChat,
  } = useChat();
  const [input, setInput] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input;
    setInput('');
    await sendMessage(text);
  };

  const isHumanMode = conversation?.mode === 'human_requested' || conversation?.mode === 'human';

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="card flex h-[76vh] min-h-[540px] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-slate-900 to-brand-950 px-6 py-4 text-white dark:border-slate-800">
          <div>
            <h1 className="flex items-center gap-2 font-display text-lg font-bold">
              <Sparkles className="h-5 w-5 text-brand-300" />
              {isHumanMode ? 'Live Human Customer Support' : 'ShopBot AI Shopping Assistant'}
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-300">
              <Cpu className="h-3.5 w-3.5" />
              {isHumanMode
                ? conversation?.status === 'assigned'
                  ? `Live chat with ${conversation.assignedAgent?.name || 'Support Agent'}`
                  : 'Queued for human specialist — AI has stepped back'
                : aiStatus.isFallback
                ? 'Deterministic Fallback Mode — connected to live MongoDB tools'
                : 'Live Gemini Function Calling — 10 real backend tools active'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!isHumanMode && (
              <button
                type="button"
                onClick={() => requestHumanSupport()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                <Headset className="h-3.5 w-3.5" /> Talk to Human
              </button>
            )}
            <button
              type="button"
              onClick={startNewChat}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" /> New Chat
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50 p-5 sm:p-6 dark:bg-slate-950">
          {messages.length === 0 ? (
            <div className="mx-auto max-w-2xl py-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-600 dark:bg-brand-950 dark:text-brand-400">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
                How can I help you shop today?
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Every price, stock count, cart update, order lookup, and support ticket comes straight from our live database.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => sendMessage(s)}
                    className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 shadow-sm transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => <ChatMessageView key={msg._id} msg={msg} />)
          )}

          {(sending || typingUser) && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-brand-500" />
              {typingUser ? `${typingUser.name} is typing...` : 'Running live store tools...'}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-3 border-t border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            placeholder={isHumanMode ? 'Type a message for our support specialist...' : 'Ask ShopBot AI to search, compare, track, or add to cart...'}
            className="input flex-1 py-3"
          />
          <button type="submit" disabled={!input.trim() || sending} className="btn-primary py-3 px-6">
            <Send className="h-4 w-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
