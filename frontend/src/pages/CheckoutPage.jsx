import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, Clock, CheckCircle2, CreditCard, Smartphone, Truck, Lock } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { orderApi } from '../api/client';
import { formatINR, generateIdempotencyKey } from '../utils/format';

export function CheckoutPage() {
  const { cart, fetchCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const defaultAddr = user?.savedAddresses?.find((a) => a.isDefault) || user?.savedAddresses?.[0];

  const [customerInfo, setCustomerInfo] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || defaultAddr?.phone || '',
  });
  const [address, setAddress] = useState({
    fullName: defaultAddr?.fullName || user?.name || '',
    phone: defaultAddr?.phone || user?.phone || '',
    line1: defaultAddr?.line1 || '',
    line2: defaultAddr?.line2 || '',
    city: defaultAddr?.city || '',
    state: defaultAddr?.state || '',
    postalCode: defaultAddr?.postalCode || '',
    country: defaultAddr?.country || 'India',
  });
  const [paymentMethod, setPaymentMethod] = useState('mock_card');
  const [draft, setDraft] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey());
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [wasReplay, setWasReplay] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!draft?.expiresAt || confirmedOrder) return undefined;
    const tick = () => {
      const remain = Math.max(0, Math.floor((new Date(draft.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(remain);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [draft, confirmedOrder]);

  const handleReserveStock = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const created = await orderApi.createDraft({
        customerInfo,
        shippingAddress: address,
        paymentMethod,
        couponCode: cart.coupon?.code || null,
      });
      setDraft(created);
      setIdempotencyKey(generateIdempotencyKey());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (!draft) return;
    setBusy(true);
    setError('');
    try {
      const res = await orderApi.confirm({
        draftOrderId: draft._id,
        idempotencyKey,
        paymentMethod,
      });
      setConfirmedOrder(res.order);
      setWasReplay(res.idempotentReplay);
      await fetchCart();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="card p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            Order Confirmed!
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Order Number: <strong className="text-slate-900 dark:text-white">{confirmedOrder.orderNumber}</strong>
            {wasReplay && ' (idempotent replay — no duplicate order created)'}
          </p>

          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
            <strong>Demo Payment Notice:</strong> This order used the Mock Demo Payment Provider ({confirmedOrder.payment?.method}). No real financial transaction occurred.
          </div>

          <div className="mt-6 rounded-xl bg-slate-50 p-4 text-left text-sm dark:bg-slate-800/60">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Paid (Mock)</span>
              <span className="font-bold text-slate-900 dark:text-white">{formatINR(confirmedOrder.totalAmount)}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-slate-500">Status</span>
              <span className="font-semibold capitalize text-emerald-600">{confirmedOrder.status}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-slate-500">Mock Ref</span>
              <span className="font-mono text-xs">{confirmedOrder.payment?.transactionRef || 'COD Pending'}</span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/orders" className="btn-primary">Track Order</Link>
            <Link to="/products" className="btn-secondary">Continue Shopping</Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.items.length === 0 && !draft) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">Nothing to check out</h1>
        <Link to="/products" className="btn-primary mt-5">Browse Catalog</Link>
      </div>
    );
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">Secure Checkout</h1>
          <p className="mt-1 text-sm text-slate-500">Two-phase inventory reservation with idempotent order confirmation.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          <ShieldAlert className="h-4 w-4" /> Mock Demo Payment Only — No Real Charges
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {!draft ? (
            <form onSubmit={handleReserveStock} className="card space-y-6 p-6">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">1. Customer Information</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input required placeholder="Full Name" value={customerInfo.name} onChange={(e) => setCustomerInfo({ ...customerInfo, name: e.target.value })} className="input" />
                  <input required type="email" placeholder="Email" value={customerInfo.email} onChange={(e) => setCustomerInfo({ ...customerInfo, email: e.target.value })} className="input" />
                  <input required placeholder="Phone Number" value={customerInfo.phone} onChange={(e) => setCustomerInfo({ ...customerInfo, phone: e.target.value })} className="input sm:col-span-2" />
                </div>
              </div>

              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">2. Shipping Address</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input required placeholder="Recipient Name" value={address.fullName} onChange={(e) => setAddress({ ...address, fullName: e.target.value })} className="input" />
                  <input required placeholder="Delivery Phone" value={address.phone} onChange={(e) => setAddress({ ...address, phone: e.target.value })} className="input" />
                  <input required placeholder="Address Line 1" value={address.line1} onChange={(e) => setAddress({ ...address, line1: e.target.value })} className="input sm:col-span-2" />
                  <input placeholder="Apartment, suite (optional)" value={address.line2} onChange={(e) => setAddress({ ...address, line2: e.target.value })} className="input sm:col-span-2" />
                  <input required placeholder="City" value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} className="input" />
                  <input required placeholder="State" value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })} className="input" />
                  <input required placeholder="PIN / Postal Code" value={address.postalCode} onChange={(e) => setAddress({ ...address, postalCode: e.target.value })} className="input" />
                  <input required placeholder="Country" value={address.country} onChange={(e) => setAddress({ ...address, country: e.target.value })} className="input" />
                </div>
              </div>

              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">3. Mock Payment Method</h2>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {[
                    { id: 'mock_card', label: 'Mock Card', icon: CreditCard },
                    { id: 'mock_upi', label: 'Mock UPI', icon: Smartphone },
                    { id: 'mock_cod', label: 'Mock COD', icon: Truck },
                  ].map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaymentMethod(id)}
                      className={`flex items-center gap-2 rounded-xl border p-3 text-sm font-semibold transition ${
                        paymentMethod === id
                          ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                          : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="h-4 w-4" /> {label}
                    </button>
                  ))}
                </div>
              </div>

              <button type="submit" disabled={busy} className="btn-primary w-full py-3">
                <Lock className="h-4 w-4" /> {busy ? 'Reserving Inventory...' : 'Reserve Stock & Review Order'}
              </button>
            </form>
          ) : (
            <div className="card space-y-5 p-6">
              <div className="flex items-center justify-between rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:bg-brand-950/60 dark:text-brand-200">
                <span className="flex items-center gap-2 font-semibold">
                  <Clock className="h-4 w-4" /> Stock Reserved ({draft.draftNumber})
                </span>
                <span className="font-mono font-bold">{mins}:{secs}</span>
              </div>

              <div className="text-sm text-slate-600 dark:text-slate-300">
                <p className="font-semibold text-slate-900 dark:text-white">Delivering to:</p>
                <p className="mt-1">{draft.shippingAddress.fullName} — {draft.shippingAddress.phone}</p>
                <p>{draft.shippingAddress.line1}{draft.shippingAddress.line2 ? `, ${draft.shippingAddress.line2}` : ''}</p>
                <p>{draft.shippingAddress.city}, {draft.shippingAddress.state} {draft.shippingAddress.postalCode}</p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3 text-xs font-mono text-slate-500 dark:bg-slate-800/70">
                Idempotency Key: {idempotencyKey}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    await orderApi.cancelDraft(draft._id).catch(() => {});
                    setDraft(null);
                  }}
                  className="btn-secondary flex-1"
                >
                  Cancel & Release Stock
                </button>
                <button
                  type="button"
                  onClick={handleConfirmOrder}
                  disabled={busy || secondsLeft === 0}
                  className="btn-primary flex-1 py-3"
                >
                  {busy ? 'Confirming...' : `Confirm Order (${formatINR(draft.totalAmount)})`}
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate('/cart')}
                className="w-full text-center text-xs text-slate-400 hover:underline"
              >
                Return to cart
              </button>
            </div>
          )}
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5">
          <div className="card space-y-4 p-6">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Order Summary</h2>
            <div className="space-y-2.5 text-sm">
              {(draft ? draft.items : cart.items).map((item, idx) => (
                <div key={idx} className="flex justify-between gap-3">
                  <span className="truncate text-slate-600 dark:text-slate-300">
                    {item.quantity} × {item.title || item.product?.title}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">{formatINR(item.lineTotal)}</span>
                </div>
              ))}
            </div>
            <dl className="space-y-2 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{formatINR(draft ? draft.subtotal : cart.subtotal)}</dd></div>
              {(draft ? draft.discountAmount : cart.discountAmount) > 0 && (
                <div className="flex justify-between text-emerald-600"><dt>Discount</dt><dd>-{formatINR(draft ? draft.discountAmount : cart.discountAmount)}</dd></div>
              )}
              <div className="flex justify-between"><dt className="text-slate-500">GST (18%)</dt><dd>{formatINR(draft ? draft.taxAmount : cart.taxAmount)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Shipping</dt><dd>{(draft ? draft.shippingAmount : cart.shippingAmount) === 0 ? 'FREE' : formatINR(draft ? draft.shippingAmount : cart.shippingAmount)}</dd></div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-extrabold text-slate-900 dark:border-slate-800 dark:text-white">
                <dt>Total</dt>
                <dd>{formatINR(draft ? draft.totalAmount : cart.totalAmount)}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
