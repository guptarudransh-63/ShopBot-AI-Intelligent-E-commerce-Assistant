import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  IndianRupee,
  ShoppingBag,
  Users,
  Package,
  AlertTriangle,
  TrendingUp,
  Headset,
  Ticket,
} from 'lucide-react';
import { adminApi } from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { formatDateTime, formatINR, getStatusBadgeClass } from '../utils/format';

export function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .dashboard(30)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading analytics..." />;
  if (error) return <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</div>;

  const { kpis, salesTrend, statusBreakdown, recentOrders, bestSellingProducts, lowStockProducts } = data;

  const cards = [
    { label: 'Total Revenue', value: formatINR(kpis.totalRevenue), icon: IndianRupee, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60' },
    { label: 'Total Orders', value: kpis.totalOrders, icon: ShoppingBag, color: 'text-brand-600 bg-brand-50 dark:bg-brand-950/60' },
    { label: 'Average Order Value', value: formatINR(kpis.averageOrderValue), icon: TrendingUp, color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/60' },
    { label: 'Customers', value: kpis.totalCustomers, icon: Users, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/60' },
    { label: 'Active Products', value: kpis.totalProducts, icon: Package, color: 'text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-200' },
    { label: 'Low Stock Alerts', value: kpis.lowStockCount, icon: AlertTriangle, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60' },
    { label: 'Active Support', value: kpis.activeSupportCount, icon: Headset, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60' },
    { label: 'Open Tickets', value: kpis.openTicketsCount, icon: Ticket, color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">Analytics Overview</h1>
        <p className="text-sm text-slate-500">Live sales, inventory health, and support operations (last 30 days).</p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">{label}</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">{value}</p>
            </div>
            <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${color}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-8">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Revenue Trend</h2>
          <div className="mt-4 h-72 w-full">
            {salesTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">No sales trend data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesTrend}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                  <Tooltip formatter={(value) => formatINR(value)} />
                  <Area type="monotone" dataKey="revenue" stroke="#4f46e5" strokeWidth={2.5} fill="url(#revGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-5 lg:col-span-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Orders by Status</h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusBreakdown} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                <YAxis type="category" dataKey="status" width={95} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#6366f1" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Low Stock & Best Sellers */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Low-Stock Alerts
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">SKU</th>
                  <th className="px-4 py-2.5">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {lowStockProducts.length === 0 ? (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-slate-400">All inventory levels are healthy</td></tr>
                ) : (
                  lowStockProducts.map((p) => (
                    <tr key={p._id}>
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">{p.title}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{p.sku}</td>
                      <td className="px-4 py-2.5">
                        <span className={`badge ${p.availableStock === 0 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>
                          {p.availableStock} left
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Best-Selling Products</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">Price</th>
                  <th className="px-4 py-2.5">Sold</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bestSellingProducts.map((p) => (
                  <tr key={p._id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">{p.title}</td>
                    <td className="px-4 py-2.5">{formatINR(p.price)}</td>
                    <td className="px-4 py-2.5 font-semibold text-emerald-600">{p.soldCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Recent Orders</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/50">
              <tr>
                <th className="px-4 py-2.5">Order</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Total</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentOrders.map((o) => (
                <tr key={o._id}>
                  <td className="px-4 py-2.5 font-mono text-xs font-bold">{o.orderNumber}</td>
                  <td className="px-4 py-2.5">{o.customerInfo?.name || o.user?.name}</td>
                  <td className="px-4 py-2.5 font-semibold">{formatINR(o.totalAmount)}</td>
                  <td className="px-4 py-2.5">
                    <span className={`badge ${getStatusBadgeClass(o.status)}`}>{o.status.replace(/_/g, ' ')}</span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{formatDateTime(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
