import { Link } from 'react-router-dom';
import { Sparkles, ShieldCheck, Truck, Headset } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-600 to-violet-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                ShopBot AI
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Intelligent e-commerce storefront powered by Gemini function calling, real-time inventory reservations, and live Socket.IO human support.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">Store</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-500 dark:text-slate-400">
              <li><Link to="/products" className="hover:text-brand-600">All Products</Link></li>
              <li><Link to="/products?category=audio" className="hover:text-brand-600">Audio</Link></li>
              <li><Link to="/products?category=laptops" className="hover:text-brand-600">Laptops</Link></li>
              <li><Link to="/products?category=smartphones" className="hover:text-brand-600">Smartphones</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">Experience</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-500 dark:text-slate-400">
              <li><Link to="/assistant" className="hover:text-brand-600">AI Shopping Assistant</Link></li>
              <li><Link to="/cart" className="hover:text-brand-600">Shopping Cart</Link></li>
              <li><Link to="/orders" className="hover:text-brand-600">Track Orders</Link></li>
              <li><Link to="/account" className="hover:text-brand-600">Customer Account</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">Platform Guarantees</h4>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-500 dark:text-slate-400">
              <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-500" /> Demo mock payments only</li>
              <li className="flex items-center gap-2"><Truck className="h-4 w-4 text-brand-500" /> Idempotent checkout engine</li>
              <li className="flex items-center gap-2"><Headset className="h-4 w-4 text-violet-500" /> Live human handoff queue</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-400 sm:flex-row dark:border-slate-800">
          <p>© {new Date().getFullYear()} ShopBot AI. Built for intelligent commerce.</p>
          <p>Demo Notice: Checkout uses a mock payment provider — no real charges are processed.</p>
        </div>
      </div>
    </footer>
  );
}
