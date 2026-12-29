import { useEffect, useState } from 'react';
import { RefreshCw, Tag, Plus } from 'lucide-react';
import { adminApi } from '../api/client';
import { formatDateTime, formatINR } from '../utils/format';

export function AdminCouponsPage() {
  const [coupons, setCoupons] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [form, setForm] = useState({ code: '', description: '', discountType: 'percent', discountValue: 10, minOrderAmount: 999 });
  const [notice, setNotice] = useState('');

  const load = () => {
    Promise.all([adminApi.coupons(), adminApi.reservations()]).then(([c, r]) => {
      setCoupons(c);
      setReservations(r);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    await adminApi.createCoupon({
      ...form,
      discountValue: Number(form.discountValue),
      minOrderAmount: Number(form.minOrderAmount),
    });
    setForm({ code: '', description: '', discountType: 'percent', discountValue: 10, minOrderAmount: 999 });
    load();
  };

  const handleSweep = async () => {
    const res = await adminApi.sweepReservations();
    setNotice(`Released ${res.releasedCount} expired reservation(s).`);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">Coupons & Reservations</h1>
          <p className="text-sm text-slate-500">Create discount codes and monitor active checkout stock holds.</p>
        </div>
        <button type="button" onClick={handleSweep} className="btn-secondary">
          <RefreshCw className="h-4 w-4" /> Sweep Expired Holds
        </button>
      </div>

      {notice && <div className="rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-700">{notice}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleCreate} className="card space-y-3 p-5 lg:col-span-5">
          <h2 className="flex items-center gap-2 font-display text-base font-bold"><Plus className="h-4 w-4" /> Create Coupon</h2>
          <input required placeholder="CODE (e.g. LAUNCH20)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="input uppercase" />
          <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" />
          <div className="grid grid-cols-3 gap-2">
            <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} className="input">
              <option value="percent">%</option>
              <option value="fixed">₹</option>
            </select>
            <input required type="number" min="1" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} className="input" />
            <input type="number" min="0" placeholder="Min ₹" value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })} className="input" />
          </div>
          <button type="submit" className="btn-primary w-full">Save Coupon</button>
        </form>

        <div className="card overflow-hidden lg:col-span-7">
          <div className="border-b border-slate-100 px-5 py-3.5 font-display text-base font-bold dark:border-slate-800">Active Coupons</div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {coupons.map((cp) => (
              <div key={cp._id} className="flex items-center justify-between px-5 py-3 text-sm">
                <div>
                  <p className="flex items-center gap-1.5 font-mono font-bold"><Tag className="h-3.5 w-3.5 text-brand-600" /> {cp.code}</p>
                  <p className="text-xs text-slate-500">
                    {cp.discountType === 'percent' ? `${cp.discountValue}% off` : `${formatINR(cp.discountValue)} off`} • Min {formatINR(cp.minOrderAmount)} • Used {cp.usedCount}×
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await adminApi.toggleCoupon(cp._id);
                    load();
                  }}
                  className={`badge cursor-pointer ${cp.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                >
                  {cp.isActive ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5 font-display text-base font-bold dark:border-slate-800">
          Active Inventory Reservations ({reservations.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/50">
              <tr>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Qty Held</th>
                <th className="px-4 py-2.5">Expires</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {reservations.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-400">No active stock reservations</td></tr>
              ) : (
                reservations.map((r) => (
                  <tr key={r._id}>
                    <td className="px-4 py-2.5 font-medium">{r.product?.title}</td>
                    <td className="px-4 py-2.5 text-xs">{r.user?.email}</td>
                    <td className="px-4 py-2.5 font-bold">{r.quantity}</td>
                    <td className="px-4 py-2.5 text-xs">{formatDateTime(r.expiresAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
