import { useEffect, useState } from 'react';
import { adminApi } from '../api/client';
import { formatINR } from '../utils/format';

export function AdminCustomersPage() {
  const [users, setUsers] = useState([]);

  const load = () => adminApi.customers().then(setUsers);
  useEffect(() => {
    load();
  }, []);

  const toggleActive = async (u) => {
    await adminApi.updateUser(u._id, { isActive: !u.isActive });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">Customers & Staff</h1>
        <p className="text-sm text-slate-500">Review orders, spend, support conversations, and manage account access.</p>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/50">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3">Total Spent</th>
                <th className="px-4 py-3">Chats</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 dark:text-white">{u.name}</p>
                    <p className="text-xs text-slate-400">{u.email}</p>
                  </td>
                  <td className="px-4 py-3"><span className="badge bg-brand-50 uppercase text-brand-700 dark:bg-brand-950 dark:text-brand-300">{u.role}</span></td>
                  <td className="px-4 py-3">{u.orderCount}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(u.totalSpent)}</td>
                  <td className="px-4 py-3">{u.supportConversations}</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                      {u.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {u.role !== 'admin' && (
                      <button type="button" onClick={() => toggleActive(u)} className="btn-secondary py-1 text-xs">
                        {u.isActive ? 'Suspend' : 'Reactivate'}
                      </button>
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
