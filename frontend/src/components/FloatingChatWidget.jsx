import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Send,
  X,
  Headset,
  RotateCcw,
  Wrench,
  Package,
  ShoppingCart,
  Ticket,
  Cpu,
  UserCheck,
  Loader2,
} from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatINR, renderInlineMarkdown, resolveImageUrl, getStatusBadgeClass } from '../utils/format';

const QUICK_PROMPTS = [
  'Find wireless headphones under ₹3,000',
  'Recommend a laptop for programming',
  'Show me the best-selling products',
  'Which products are currently in stock?',
  'Track my recent order',
];

function FormattedText({ text }) {
  const parts = renderInlineMarkdown(text);
  return (
    <span className="whitespace-pre-wrap break-words">
      {parts.map((p) => {
        if (p.type === 'bold') return <strong key={p.key} className="font-semibold">{p.text}</strong>;
        if (p.type === 'italic') return <em key={p.key}>{p.text}</em>;
        return <span key={p.key}>{p.text}</span>;
      })}
    </span>
  );
}

export function ChatMessageView({ msg }) {
  const { addToCart } = useCart();
  const isUser = msg.senderRole === 'customer';
  const isSystem = msg.senderRole === 'system';
  const isAgent = msg.senderRole === 'agent';

  if (isSystem) {
    return (
      <div className="my-2 flex justify-center">
        <div className="max-w-[90%] rounded-xl border border-amber-200/70 bg-amber-50/80 px-3 py-2 text-center text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
          {msg.content}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
        {isAgent && <UserCheck className="h-3 w-3 text-emerald-500" />}
        {!isUser && !isAgent && <Sparkles className="h-3 w-3 text-brand-500" />}
        <span>{isUser ? 'You' : msg.senderName || (isAgent ? 'Support Agent' : 'ShopBot AI')}</span>
        {msg.aiMeta?.provider && (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
              msg.aiMeta.isFallback
                ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                : 'bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300'
            }`}
          >
            {msg.aiMeta.isFallback ? 'Fallback' : 'Gemini'}
          </span>
        )}
      </div>

      <div
        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
          isUser
            ? 'rounded-tr-sm bg-slate-900 text-white dark:bg-brand-600'
            : isAgent
            ? 'rounded-tl-sm border border-emerald-200 bg-emerald-50 text-slate-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-slate-100'
            : 'rounded-tl-sm border border-slate-200 bg-white text-slate-800 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
        }`}
      >
        <FormattedText text={msg.content} />
      </div>

      {/* Tool execution badges */}
      {msg.toolCalls?.length > 0 && (
        <div className="mt-1.5 flex max-w-[90%] flex-wrap gap-1">
          {msg.toolCalls.map((tc, i) => (
            <span
              key={i}
              title={tc.resultSummary}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
            >
              <Wrench className="h-2.5 w-2.5" /> {tc.name}
            </span>
          ))}
        </div>
      )}

      {/* Comparison table */}
      {msg.comparisonTable?.products?.length >= 2 && (
        <div className="mt-2 w-full max-w-[96%] overflow-x-auto rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[340px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800">
                <th className="py-1.5 pr-2 font-semibold text-slate-500">Feature</th>
                {msg.comparisonTable.products.map((p) => (
                  <th key={p._id} className="px-2 py-1.5 font-semibold text-slate-900 dark:text-white">
                    {p.title.split(' ').slice(0, 3).join(' ')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-100 dark:border-slate-800">
                <td className="py-1.5 pr-2 text-slate-500">Price</td>
                {msg.comparisonTable.products.map((p) => (
                  <td key={p._id} className="px-2 py-1.5 font-bold text-brand-600 dark:text-brand-400">
                    {formatINR(p.price)}
                  </td>
                ))}
              </tr>
              <tr className="border-b border-slate-100 dark:border-slate-800">
                <td className="py-1.5 pr-2 text-slate-500">Stock</td>
                {msg.comparisonTable.products.map((p) => (
                  <td key={p._id} className="px-2 py-1.5">
                    {p.availableStock > 0 ? `${p.availableStock} left` : 'Out'}
                  </td>
                ))}
              </tr>
              {(msg.comparisonTable.specKeys || []).slice(0, 4).map((key) => (
                <tr key={key} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                  <td className="py-1.5 pr-2 capitalize text-slate-500">{key}</td>
                  {msg.comparisonTable.products.map((p) => (
                    <td key={p._id} className="px-2 py-1.5 text-slate-700 dark:text-slate-300">
                      {p.specs?.[key] || '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Inline product cards */}
      {msg.productCards?.length > 0 && !msg.comparisonTable && (
        <div className="mt-2 grid w-full max-w-[96%] gap-2 sm:grid-cols-2">
          {msg.productCards.slice(0, 4).map((p) => (
            <div
              key={p._id}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <img
                src={resolveImageUrl(p.image)}
                alt={p.title}
                className="h-12 w-12 shrink-0 rounded-lg object-cover bg-slate-100"
              />
              <div className="min-w-0 flex-1">
                <Link
                  to={`/products/${p.slug || p._id}`}
                  className="block truncate text-xs font-semibold text-slate-900 hover:text-brand-600 dark:text-white"
                >
                  {p.title}
                </Link>
                <div className="flex items-center justify-between gap-1 mt-0.5">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{formatINR(p.price)}</span>
                  <span className={`text-[10px] font-medium ${p.availableStock > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                    {p.availableStock > 0 ? `${p.availableStock} in stock` : 'Out'}
                  </span>
                </div>
                {p.availableStock > 0 && (
                  <button
                    type="button"
                    onClick={() => addToCart(p._id, 1)}
                    className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-brand-600 hover:underline dark:text-brand-400"
                  >
                    <ShoppingCart className="h-2.5 w-2.5" /> Add
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Order status card */}
      {msg.orderCard && (
        <div className="mt-2 w-full max-w-[92%] rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
              <Package className="h-3.5 w-3.5 text-brand-600" /> {msg.orderCard.orderNumber}
            </span>
            <span className={`badge ${getStatusBadgeClass(msg.orderCard.status)}`}>
              {msg.orderCard.status.replace(/_/g, ' ')}
            </span>
          </div>
          <p className="mt-1 text-slate-600 dark:text-slate-400">
            Total: <strong>{formatINR(msg.orderCard.totalAmount)}</strong> • {msg.orderCard.itemCount} item(s)
          </p>
          {msg.orderCard.trackingNumber && (
            <p className="mt-0.5 text-slate-500">Tracking: {msg.orderCard.trackingNumber}</p>
          )}
        </div>
      )}

      {/* Support ticket card */}
      {msg.ticketCard && (
        <div className="mt-2 w-full max-w-[92%] rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs dark:border-indigo-900 dark:bg-indigo-950/40">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-bold text-indigo-900 dark:text-indigo-200">
              <Ticket className="h-3.5 w-3.5" /> {msg.ticketCard.ticketNumber}
            </span>
            <span className="badge bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
              {msg.ticketCard.status}
            </span>
          </div>
          <p className="mt-1 text-indigo-800 dark:text-indigo-300">{msg.ticketCard.subject}</p>
        </div>
      )}
    </div>
  );
}

export function FloatingChatWidget() {
  const { isAuthenticated } = useAuth();
  const {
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
  } = useChat();
  const [draft, setDraft] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, sending]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    const text = draft;
    setDraft('');
    await sendMessage(text);
  };

  const isHumanMode = conversation?.mode === 'human_requested' || conversation?.mode === 'human';

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open ShopBot AI Assistant"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-full bg-gradient-to-r from-brand-600 to-violet-600 px-5 py-3.5 text-sm font-semibold text-white shadow-float transition hover:scale-105 hover:from-brand-500 hover:to-violet-500"
        >
          <Sparkles className="h-5 w-5" />
          <span className="hidden sm:inline">Ask ShopBot AI</span>
        </button>
      )}

      {isOpen && (
        <div className="fixed bottom-4 right-4 z-50 flex h-[600px] max-h-[85vh] w-[400px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-float dark:border-slate-800 dark:bg-slate-950">
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-slate-900 to-brand-950 px-4 py-3.5 text-white">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-brand-300" />
                <span className="font-display text-sm font-bold">
                  {isHumanMode ? 'Live Human Support' : 'ShopBot AI Assistant'}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-300">
                <Cpu className="h-3 w-3" />
                {isHumanMode ? (
                  <span className="text-emerald-300">
                    {conversation?.status === 'assigned'
                      ? `Connected with ${conversation.assignedAgent?.name || 'Agent'}`
                      : 'Waiting for support agent...'}
                  </span>
                ) : (
                  <span>
                    {aiStatus.isFallback ? 'Deterministic Fallback Mode' : 'Gemini Function Calling'}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1">
              {isAuthenticated && (
                <>
                  {!isHumanMode && (
                    <button
                      type="button"
                      onClick={() => requestHumanSupport()}
                      title="Talk to a human support agent"
                      className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                    >
                      <Headset className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={startNewChat}
                    title="Start new conversation"
                    className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close chat"
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 dark:bg-slate-950">
            {!isAuthenticated ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-600 dark:bg-brand-950 dark:text-brand-400">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-900 dark:text-white">
                  Sign in for personalized AI shopping
                </h3>
                <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                  Search products, manage your cart, track orders, and connect with live support agents directly inside chat.
                </p>
                <Link to="/login" onClick={() => setIsOpen(false)} className="btn-primary mt-4 text-xs">
                  Sign in to Chat
                </Link>
              </div>
            ) : messages.length === 0 ? (
              <div className="space-y-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  Hi! Ask me to find products by budget, compare specs, check live stock, add items to your cart, track orders, or connect you with a human agent.
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-left text-[11px] font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => <ChatMessageView key={msg._id} msg={msg} />)
            )}

            {(sending || typingUser) && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-500" />
                {typingUser ? `${typingUser.name} is typing...` : 'Checking live store database...'}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input */}
          {isAuthenticated && (
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  isHumanMode ? 'Message support specialist...' : 'Ask ShopBot AI anything...'
                }
                disabled={sending}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                aria-label="Send message"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-500 disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}
