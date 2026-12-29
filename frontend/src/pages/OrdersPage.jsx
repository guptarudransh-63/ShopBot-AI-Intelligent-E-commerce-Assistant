import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Truck, RotateCcw, Clock } from 'lucide-react';
import { orderApi } from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { formatDateTime, formatINR, getStatusBadgeClass } from '../utils/format';

export function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refundOrder, setRefundOrder] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    orderApi
      .mine()
      .then(setOrders)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const submitRefund = async (e) => {
    e.preventDefault();
    if (!refundOrder) return;
    setError('');
    try {
      await orderApi.requestRefund(refundOrder._id, refundReason);
      setNotice(`Refund requested for ${refundOrder.orderNumber}.`);
      setRefundOrder(null);
      setRefundReason('');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingSpinner fullScreen label="Loading your orders..." />;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">My Orders</h1>
      <p className="mt-1 text-sm text-slate-500">Track fulfillment status, timelines, and refund requests.</p>

      {notice && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div>}
      {error && <div className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {orders.length === 0 ? (
        <div className="card mt-8 p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-4 text-lg font-bold">No orders yet</h2>
          <Link to="/products" className="btn-primary mt-5">Start Shopping</Link>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {orders.map((o) => (
            <div key={o._id} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{o.orderNumber}</span>
                  <span className={`badge ${getStatusBadgeClass(o.status)}`}>{o.status.replace(/_/g, ' ')}</span>
                  {o.payment?.isMock && (
                    <span className="badge bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      Mock Payment
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400">{formatDateTime(o.createdAt)}</span>
              </div>

              <div className="p-5">
                <div className="space-y-2 text-sm">
                  {o.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-3">
                      <span className="text-slate-700 dark:text-slate-200">
                        {item.quantity} × <strong>{item.title}</strong>
                      </span>
                      <span className="font-semibold">{formatINR(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>

                {o.trackingNumber && (
                  <p className="mt-3 flex items-center gap-2 text-xs text-indigo-600 dark:text-indigo-400">
                    <Truck className="h-3.5 w-3.5" /> {o.carrier || 'Courier'} • Tracking: <strong>{o.trackingNumber}</strong>
                  </p>
                )}

                {o.timeline?.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Order Timeline</p>
                    <div className="space-y-1.5">
                      {o.timeline.slice(-4).map((ev, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-xs text-slate-500">
                          <Clock className="h-3 w-3 shrink-0 text-brand-500" />
                          <span className="font-semibold capitalize text-slate-700 dark:text-slate-300">
                            {ev.status.replace(/_/g, ' ')}
                          </span>
                          <span>— {ev.note}</span>
                          <span className="ml-auto hidden text-[10px] text-slate-400 sm:inline">{formatDateTime(ev.timestamp)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <span className="text-base font-extrabold text-slate-900 dark:text-white">
                    Total: {formatINR(o.totalAmount)}
                  </span>
                  {['confirmed', 'processing', 'shipped', 'delivered'].includes(o.status) && (
                    <button
                      type="button"
                      onClick={() => setRefundOrder(o)}
                      className="btn-secondary py-1.5 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Request Refund
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {refundOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form onSubmit={submitRefund} className="card w-full max-w-md space-y-4 p-6">
            <h3 className="font-display text-lg font-bold">Request Refund — {refundOrder.orderNumber}</h3>
            <textarea
              required
              minLength={5}
              rows={4}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Tell us why you're requesting a refund..."
              className="input"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundOrder(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Submit Request</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
