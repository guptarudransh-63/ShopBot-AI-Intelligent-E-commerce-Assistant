import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Minus, Plus, Tag, ArrowRight, ShoppingBag, AlertTriangle } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { cartApi } from '../api/client';
import { formatINR, resolveImageUrl } from '../utils/format';

export function CartPage() {
  const { cart, updateQuantity, removeItem, applyCoupon, removeCoupon } = useCart();
  const [couponInput, setCouponInput] = useState('');
  const [coupons, setCoupons] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    cartApi.coupons().then(setCoupons).catch(() => {});
  }, []);

  const handleApplyCoupon = async (codeOverride) => {
    const code = (codeOverride || couponInput).trim().toUpperCase();
    if (!code) return;
    setError('');
    setMessage('');
    try {
      await applyCoupon(code);
      setMessage(`Coupon ${code} applied!`);
      setCouponInput('');
    } catch (err) {
      setError(err.message);
    }
  };

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-900">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold text-slate-900 dark:text-white">Your cart is empty</h1>
        <p className="mt-2 text-sm text-slate-500">Explore our catalog or ask ShopBot AI to find the right product.</p>
        <Link to="/products" className="btn-primary mt-6">Browse Products</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">Shopping Cart</h1>
      <p className="mt-1 text-sm text-slate-500">{cart.itemCount} item(s) — live prices verified against our database.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {cart.items.map((item) => (
            <div key={item._id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              <img
                src={resolveImageUrl(item.product.image)}
                alt={item.product.title}
                className="h-24 w-28 shrink-0 rounded-xl bg-slate-100 object-cover"
              />
              <div className="min-w-0 flex-1">
                <Link to={`/products/${item.product.slug}`} className="font-semibold text-slate-900 hover:text-brand-600 dark:text-white">
                  {item.product.title}
                </Link>
                <p className="text-xs text-slate-400">{item.product.brand} • SKU: {item.product.sku}</p>
                <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{formatINR(item.unitPrice)} each</p>
                {item.stockIssue ? (
                  <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-rose-600">
                    <AlertTriangle className="h-3.5 w-3.5" /> {item.stockIssue}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-emerald-600">{item.product.availableStock} available in stock</p>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item._id, Math.max(1, item.quantity - 1))}
                    disabled={item.quantity <= 1}
                    className="p-2 text-slate-600 hover:text-slate-900 disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(item._id, item.quantity + 1).catch((err) => setError(err.message))}
                    disabled={item.quantity >= item.product.availableStock}
                    className="p-2 text-slate-600 hover:text-slate-900 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-900 dark:text-white">{formatINR(item.lineTotal)}</span>
                  <button
                    type="button"
                    onClick={() => removeItem(item._id)}
                    aria-label={`Remove ${item.product.title}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="lg:col-span-4">
          <div className="card sticky top-24 space-y-5 p-6">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Order Summary</h2>

            {/* Coupon */}
            <div>
              <label className="text-xs font-semibold text-slate-500">Discount Code</label>
              <div className="mt-1.5 flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="WELCOME10"
                  className="input py-2 uppercase"
                />
                <button type="button" onClick={() => handleApplyCoupon()} className="btn-secondary py-2">
                  Apply
                </button>
              </div>
              {cart.coupon && (
                <div className="mt-2 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-1.5 text-xs text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <span className="flex items-center gap-1 font-semibold"><Tag className="h-3 w-3" /> {cart.coupon.code}</span>
                  <button type="button" onClick={removeCoupon} className="font-bold hover:underline">Remove</button>
                </div>
              )}
              {message && <p className="mt-1.5 text-xs text-emerald-600">{message}</p>}
              {error && <p className="mt-1.5 text-xs text-rose-600">{error}</p>}
              {coupons.length > 0 && !cart.coupon && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {coupons.map((cp) => (
                    <button
                      key={cp.code}
                      type="button"
                      onClick={() => handleApplyCoupon(cp.code)}
                      className="rounded-full border border-dashed border-brand-300 bg-brand-50/60 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-700 dark:bg-brand-950/50 dark:text-brand-300"
                    >
                      {cp.code}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <dl className="space-y-2.5 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
              <div className="flex justify-between">
                <dt className="text-slate-500">Subtotal</dt>
                <dd className="font-medium text-slate-900 dark:text-white">{formatINR(cart.subtotal)}</dd>
              </div>
              {cart.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <dt>Discount</dt>
                  <dd>-{formatINR(cart.discountAmount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-slate-500">GST (18%)</dt>
                <dd className="font-medium">{formatINR(cart.taxAmount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Shipping</dt>
                <dd className="font-medium">{cart.shippingAmount === 0 ? 'FREE' : formatINR(cart.shippingAmount)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-extrabold text-slate-900 dark:border-slate-800 dark:text-white">
                <dt>Total</dt>
                <dd>{formatINR(cart.totalAmount)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              disabled={cart.hasStockIssues}
              className="btn-primary w-full py-3"
            >
              Proceed to Checkout <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
