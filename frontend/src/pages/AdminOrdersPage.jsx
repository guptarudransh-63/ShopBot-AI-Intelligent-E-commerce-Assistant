import { useEffect, useState } from 'react';
import { orderApi } from '../api/client';
import { formatDateTime, formatINR, getStatusBadgeClass } from '../utils/format';

export function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    orderApi
      .listAll({ ...(statusFilter ? { status: statusFilter } : {}), ...(q ? { q } : {}), limit: 50 })
      .then((res) => setOrders(res.orders || []))
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleStatusChange = async (orderId, newStatus) => {
    setError('');
    try {
      await orderApi.updateStatus(orderId, { status: newStatus, note: `Admin updated status to ${newStatus}` });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRefundDecision = async (orderId, decision) => {
    try {
      await orderApi.reviewRefund(orderId, { decision, adminNote: `Reviewed by admin (${decision})` });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">Orders & Fulfillment</h1>
          <p className="text-sm text-slate-500">Search orders, update shipping status, and review refund requests.</p>
        </div>
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="Search ORD / email..." className="input w-48 py-2" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input w-auto py-2">
            <option value="">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="processing">Processing</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="refund_requested">Refund Requested</option>
            <option value="refunded">Refunded</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</div>}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/50">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {orders.map((o) => (
                <tr key={o._id}>
                  <td className="px-4 py-3 font-mono text-xs font-bold">{o.orderNumber}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900 dark:text-white">{o.customerInfo?.name}</p>
                    <p className="text-xs text-slate-400">{o.customerInfo?.email}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold">{formatINR(o.totalAmount)}</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${getStatusBadgeClass(o.status)}`}>{o.status.replace(/_/g, ' ')}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(o.createdAt)}</td>
                  <td className="px-4 py-3">
                    {o.status === 'refund_requested' ? (
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => handleRefundDecision(o._id, 'approved')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white">Approve</button>
                        <button type="button" onClick={() => handleRefundDecision(o._id, 'rejected')} className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white">Reject</button>
                      </div>
                    ) : (
                      <select
                        value={o.status}
                        onChange={(e) => handleStatusChange(o._id, e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
