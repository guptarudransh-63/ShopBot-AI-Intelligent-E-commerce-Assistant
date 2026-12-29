import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Upload, X } from 'lucide-react';
import { productApi } from '../api/client';
import { formatINR, resolveImageUrl } from '../utils/format';

const EMPTY_FORM = {
  title: '',
  sku: '',
  brand: '',
  category: '',
  price: '',
  compareAtPrice: '',
  stock: 10,
  shortDescription: '',
  description: '',
  images: [],
  isFeatured: false,
  isTrending: false,
};

export function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  const load = () => {
    Promise.all([
      productApi.list({ limit: 50, includeInactive: true }),
      productApi.categories(),
    ]).then(([pData, cData]) => {
      setProducts(pData.items || []);
      setCategories(cData.categories || []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, category: categories[0]?._id || '' });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p._id);
    setForm({
      title: p.title,
      sku: p.sku,
      brand: p.brand,
      category: p.category?._id || p.category,
      price: p.price,
      compareAtPrice: p.compareAtPrice || '',
      stock: p.stock,
      shortDescription: p.shortDescription || '',
      description: p.description,
      images: p.images || [],
      isFeatured: Boolean(p.isFeatured),
      isTrending: Boolean(p.isTrending),
    });
    setError('');
    setModalOpen(true);
  };

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append('images', f));
      const res = await productApi.uploadImages(fd);
      setForm((prev) => ({ ...prev, images: [...prev.images, ...res.images] }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const payload = {
      ...form,
      price: Number(form.price),
      compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
      stock: Number(form.stock),
    };
    try {
      if (editingId) {
        await productApi.update(editingId, payload);
      } else {
        await productApi.create(payload);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete "${p.title}"?`)) return;
    await productApi.remove(p._id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">Products & Inventory</h1>
          <p className="text-sm text-slate-500">Manage catalog items, pricing, discounts, images, and stock levels.</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Product
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/50">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock / Reserved</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {products.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img src={resolveImageUrl(p.images?.[0])} alt="" className="h-10 w-10 rounded-lg object-cover bg-slate-100" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{p.title}</p>
                        <p className="text-xs text-slate-400">{p.brand}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{p.sku}</td>
                  <td className="px-4 py-3 text-xs">{p.category?.name}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(p.price)}</td>
                  <td className="px-4 py-3 text-xs">
                    <span className="font-bold">{p.stock}</span> total / <span className="text-amber-600">{p.reservedStock || 0}</span> held
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => openEdit(p)} className="btn-ghost p-1.5" aria-label="Edit">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => handleDelete(p)} className="btn-ghost p-1.5 text-rose-500" aria-label="Delete">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form onSubmit={handleSubmit} className="card max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{editingId ? 'Edit Product' : 'Create Product'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost p-1"><X className="h-5 w-5" /></button>
            </div>
            {error && <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}
            <div className="grid gap-3 sm:grid-cols-2">
              <input required placeholder="Product Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input sm:col-span-2" />
              <input required placeholder="SKU (e.g. AUD-001)" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="input" />
              <input required placeholder="Brand" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="input" />
              <select required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input">
                {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
              <input required type="number" min="0" placeholder="Stock Quantity" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="input" />
              <input required type="number" min="1" placeholder="Price (₹)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="input" />
              <input type="number" min="1" placeholder="Compare-at Price (optional)" value={form.compareAtPrice} onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })} className="input" />
              <input placeholder="Short Description" value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} className="input sm:col-span-2" />
              <textarea required rows={3} placeholder="Full Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input sm:col-span-2" />
            </div>

            <div className="flex items-center gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
                Featured
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.isTrending} onChange={(e) => setForm({ ...form, isTrending: e.target.checked })} />
                Trending
              </label>
            </div>

            <div>
              <label className="btn-secondary cursor-pointer py-2 text-xs">
                <Upload className="h-3.5 w-3.5" /> {uploading ? 'Uploading...' : 'Upload Product Images'}
                <input type="file" accept="image/*" multiple onChange={handleUpload} className="hidden" />
              </label>
              {form.images.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {form.images.map((url, idx) => (
                    <img key={idx} src={resolveImageUrl(url)} alt="" className="h-12 w-12 rounded-lg border object-cover" />
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">{editingId ? 'Save Changes' : 'Create Product'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
