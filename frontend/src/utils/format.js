export function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 0,
  })}`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getStatusBadgeClass(status) {
  const map = {
    confirmed: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    processing: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    shipped: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    delivered: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    cancelled: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    refund_requested: 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
    refunded: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    waiting_for_agent: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    assigned: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    open: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    closed: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
    resolved: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
  };
  return map[status] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
}

export function resolveImageUrl(src) {
  if (!src) return '/products/pulse-anc-wireless-headphones.svg';
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) return src;
  return src;
}

export function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `order-${crypto.randomUUID()}`;
  }
  return `order-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function renderInlineMarkdown(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return { type: 'bold', text: part.slice(2, -2), key: idx };
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return { type: 'italic', text: part.slice(1, -1), key: idx };
    }
    return { type: 'text', text: part, key: idx };
  });
}
