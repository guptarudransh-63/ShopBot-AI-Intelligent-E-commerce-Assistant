import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Plus, Trash2, Save, CheckCircle2, Package } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api/client';

export function AccountPage() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [categories, setCategories] = useState((user?.preferences?.categories || []).join(', '));
  const [budgetMax, setBudgetMax] = useState(user?.preferences?.budgetMax || '');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    fullName: user?.name || '',
    phone: user?.phone || '',
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      const data = await authApi.updateProfile({
        name,
        phone,
        preferences: {
          categories: categories
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          budgetMax: budgetMax ? Number(budgetMax) : null,
        },
      });
      setUser(data.user);
      setNotice('Profile & AI preferences saved!');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const data = await authApi.addAddress(newAddr);
      setUser(data.user);
      setNewAddr({ ...newAddr, line1: '', city: '', state: '', postalCode: '' });
      setNotice('Address added!');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteAddress = async (id) => {
    const data = await authApi.deleteAddress(id);
    setUser(data.user);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">My Account</h1>
          <p className="mt-1 text-sm text-slate-500">Manage profile details, AI shopping preferences, and saved addresses.</p>
        </div>
        <Link to="/orders" className="btn-secondary">
          <Package className="h-4 w-4" /> View Order History
        </Link>
      </div>

      {notice && (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </div>
      )}
      {error && <div className="mt-4 rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{error}</div>}

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <form onSubmit={handleSaveProfile} className="card space-y-4 p-6">
          <h2 className="font-display text-lg font-bold">Profile & AI Preferences</h2>
          <div>
            <label className="text-xs font-semibold text-slate-500">Full Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="input mt-1" required />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Email</label>
            <input value={user?.email || ''} disabled className="input mt-1 opacity-60" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Favorite Categories (comma-separated for AI recommendations)</label>
            <input value={categories} onChange={(e) => setCategories(e.target.value)} placeholder="audio, laptops, gaming" className="input mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Target Max Budget (₹)</label>
            <input type="number" min="0" value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} placeholder="50000" className="input mt-1" />
          </div>
          <button type="submit" className="btn-primary w-full">
            <Save className="h-4 w-4" /> Save Changes
          </button>
        </form>

        <div className="space-y-6">
          <div className="card space-y-3 p-6">
            <h2 className="font-display text-lg font-bold">Saved Addresses</h2>
            {(user?.savedAddresses || []).length === 0 ? (
              <p className="text-sm text-slate-500">No saved addresses yet.</p>
            ) : (
              user.savedAddresses.map((addr) => (
                <div key={addr._id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
                  <div>
                    <p className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                      <MapPin className="h-3.5 w-3.5 text-brand-600" /> {addr.label} — {addr.fullName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {addr.line1}, {addr.city}, {addr.state} {addr.postalCode}
                    </p>
                  </div>
                  <button type="button" onClick={() => handleDeleteAddress(addr._id)} className="text-slate-400 hover:text-rose-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddAddress} className="card space-y-3 p-6">
            <h3 className="font-display text-sm font-bold">Add New Address</h3>
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Label (Home/Work)" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} className="input py-2" required />
              <input placeholder="Full Name" value={newAddr.fullName} onChange={(e) => setNewAddr({ ...newAddr, fullName: e.target.value })} className="input py-2" required />
              <input placeholder="Phone" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} className="input col-span-2 py-2" required />
              <input placeholder="Street Address" value={newAddr.line1} onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })} className="input col-span-2 py-2" required />
              <input placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className="input py-2" required />
              <input placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} className="input py-2" required />
              <input placeholder="PIN Code" value={newAddr.postalCode} onChange={(e) => setNewAddr({ ...newAddr, postalCode: e.target.value })} className="input col-span-2 py-2" required />
            </div>
            <button type="submit" className="btn-secondary w-full">
              <Plus className="h-4 w-4" /> Add Address
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
