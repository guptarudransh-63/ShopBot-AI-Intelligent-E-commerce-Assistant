import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  Headphones,
  Laptop,
  Smartphone,
  Watch,
  Gamepad2,
  Monitor,
  Zap,
  ShieldCheck,
  Truck,
  Headset,
  Flame,
  Tag,
} from 'lucide-react';
import { productApi } from '../api/client';
import { ProductCard } from '../components/ProductCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';

const ICON_MAP = { Headphones, Laptop, Smartphone, Watch, Gamepad2, Monitor, Zap, Tag };

export function HomePage() {
  const [data, setData] = useState({ featured: [], trending: [], deals: [], categories: [] });
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [prompt, setPrompt] = useState('');
  const navigate = useNavigate();
  const { setIsOpen, sendMessage } = useChat();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    Promise.all([
      productApi.highlights(),
      productApi.recommendations({ limit: 4 }).catch(() => ({ items: [] })),
    ])
      .then(([hl, rec]) => {
        setData(hl);
        setRecommendations(rec.items || []);
      })
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  const handleAskAI = async (e) => {
    e.preventDefault();
    const clean = prompt.trim();
    if (!clean) {
      setIsOpen(true);
      return;
    }
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setIsOpen(true);
    setPrompt('');
    await sendMessage(clean);
  };

  const requireLogin = () => navigate('/login');

  if (loading) return <LoadingSpinner fullScreen label="Loading storefront..." />;

  return (
    <div className="space-y-16 pb-8">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-br from-slate-950 via-brand-950 to-slate-900 text-white dark:border-slate-800">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-brand-200 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> Powered by Gemini Function Calling
            </span>

            <h1 className="mt-5 font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Shop smarter with an{' '}
              <span className="bg-gradient-to-r from-brand-300 via-violet-300 to-sky-300 bg-clip-text text-transparent">
                AI Assistant
              </span>{' '}
              that knows live stock.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
              Search in plain English, compare specs side by side, check real-time inventory, reserve stock at checkout, or hand off instantly to a live human specialist.
            </p>

            <form
              onSubmit={handleAskAI}
              className="mt-8 flex max-w-xl flex-col gap-2 rounded-2xl border border-white/15 bg-white/10 p-2 backdrop-blur sm:flex-row"
            >
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder='Try "Find wireless headphones under ₹3,000"'
                className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder-slate-300 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-brand-100"
              >
                <Sparkles className="h-4 w-4 text-brand-600" /> Ask AI
              </button>
            </form>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-brand-200"
              >
                Explore 32+ Products <ArrowRight className="h-4 w-4" />
              </Link>
              <span className="text-slate-600">•</span>
              <span className="text-sm text-slate-300">Use coupon <strong className="text-white">WELCOME10</strong></span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur-md">
              <div className="flex items-center gap-2 border-b border-white/10 pb-3 text-xs font-semibold text-brand-200">
                <Sparkles className="h-4 w-4" /> Live AI Assistant Preview
              </div>
              <div className="mt-4 space-y-3 text-xs">
                <div className="ml-auto w-fit rounded-2xl rounded-tr-sm bg-brand-600 px-3.5 py-2 text-white">
                  Recommend a laptop for programming under ₹85,000
                </div>
                <div className="w-[92%] rounded-2xl rounded-tl-sm bg-white/95 p-3 text-slate-800 shadow">
                  <p className="font-semibold text-brand-700">Called: search_products(category=&quot;laptops&quot;, maxPrice=85000)</p>
                  <p className="mt-1.5">
                    Top match: <strong>AeroBook Pro 14 Developer Laptop</strong> — ₹78,990 (16GB RAM, 1TB NVMe, 14&quot; 2.8K OLED). Currently in stock!
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 text-center text-[11px] text-slate-200">
                  <div className="rounded-xl bg-white/10 p-2">
                    <ShieldCheck className="mx-auto h-4 w-4 text-emerald-300" />
                    <span className="mt-1 block">DB Grounded</span>
                  </div>
                  <div className="rounded-xl bg-white/10 p-2">
                    <Truck className="mx-auto h-4 w-4 text-sky-300" />
                    <span className="mt-1 block">Stock Hold</span>
                  </div>
                  <div className="rounded-xl bg-white/10 p-2">
                    <Headset className="mx-auto h-4 w-4 text-violet-300" />
                    <span className="mt-1 block">Live Handoff</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Shop by Category</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Curated tech essentials across every desk and pocket.</p>
          </div>
          <Link to="/products" className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
            View all →
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {data.categories.map((cat) => {
            const Icon = ICON_MAP[cat.icon] || Tag;
            return (
              <Link
                key={cat._id}
                to={`/products?category=${cat.slug}`}
                className="card group flex flex-col items-center p-4 text-center hover:-translate-y-0.5 hover:border-brand-300 dark:hover:border-brand-700"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-950/70 dark:text-brand-400">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="mt-3 text-xs font-semibold text-slate-900 dark:text-white">{cat.name}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Products */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Featured Products</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Hand-picked flagship devices with live stock tracking.</p>
          </div>
          <Link to="/products?featured=true" className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
            Browse featured →
          </Link>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {data.featured.slice(0, 8).map((p) => (
            <ProductCard key={p._id} product={p} onRequireLogin={requireLogin} />
          ))}
        </div>
      </section>

      {/* Promo Banner */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-brand-600 via-violet-600 to-indigo-700 p-8 text-white shadow-card sm:p-12">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider">
                <Flame className="h-3.5 w-3.5" /> Limited Time Festival Offer
              </span>
              <h2 className="mt-3 font-display text-3xl font-extrabold">Save up to ₹5,000 with FESTIVE15</h2>
              <p className="mt-2 text-sm text-indigo-100">
                Apply <strong className="text-white">WELCOME10</strong> for 10% off your first order, <strong className="text-white">SAVE500</strong> on orders over ₹4,999, or <strong className="text-white">FESTIVE15</strong> above ₹10,000.
              </p>
            </div>
            <Link
              to="/products?sort=bestselling"
              className="rounded-xl bg-white px-6 py-3 text-sm font-bold text-slate-900 shadow transition hover:bg-indigo-50"
            >
              Shop Best Sellers
            </Link>
          </div>
        </div>
      </section>

      {/* Personalized Recommendations */}
      {recommendations.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {isAuthenticated ? 'Recommended for You' : 'Top Rated Picks'}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {isAuthenticated
                  ? 'Tailored to your saved preferences and live availability.'
                  : 'Highest-rated in-stock products loved by customers.'}
              </p>
            </div>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recommendations.map((p) => (
              <ProductCard key={p._id} product={p} onRequireLogin={requireLogin} />
            ))}
          </div>
        </section>
      )}

      {/* Trending Deals */}
      {data.deals.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Featured Deals</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">High-value in-stock products starting under ₹2,000.</p>
            </div>
            <Link to="/products?sort=price_asc" className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
              See all deals →
            </Link>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {data.deals.slice(0, 4).map((p) => (
              <ProductCard key={p._id} product={p} onRequireLogin={requireLogin} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
