import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Star, Check, AlertCircle } from 'lucide-react';
import { formatINR, resolveImageUrl } from '../utils/format';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export function ProductCard({ product, onRequireLogin }) {
  const { addToCart } = useCart();
  const { isAuthenticated } = useAuth();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState('');

  const available =
    product.availableStock !== undefined
      ? product.availableStock
      : Math.max(0, (product.stock || 0) - (product.reservedStock || 0));
  const discount =
    product.discountPercent !== undefined
      ? product.discountPercent
      : product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const handleAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      if (onRequireLogin) onRequireLogin();
      return;
    }
    setAdding(true);
    setError('');
    try {
      await addToCart(product._id, 1);
      setAdded(true);
      setTimeout(() => setAdded(false), 1600);
    } catch (err) {
      setError(err.message);
      setTimeout(() => setError(''), 2500);
    } finally {
      setAdding(false);
    }
  };

  return (
    <Link
      to={`/products/${product.slug || product._id}`}
      className="group card flex h-full flex-col overflow-hidden hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card-hover dark:hover:border-brand-800"
    >
      <div className="relative aspect-[5/4] overflow-hidden bg-slate-100 dark:bg-slate-800/70">
        <img
          src={resolveImageUrl(product.images?.[0] || product.image)}
          alt={product.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {discount > 0 && (
            <span className="badge bg-rose-600 text-white shadow-sm">-{discount}%</span>
          )}
          {available === 0 ? (
            <span className="badge bg-slate-900/85 text-white">Out of stock</span>
          ) : available <= (product.lowStockThreshold || 5) ? (
            <span className="badge bg-amber-500 text-white shadow-sm">Only {available} left</span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
            {product.brand}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {Number(product.ratingAvg || 4.5).toFixed(1)}
          </span>
        </div>

        <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900 transition-colors group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-400">
          {product.title}
        </h3>

        {product.shortDescription && (
          <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
            {product.shortDescription}
          </p>
        )}

        <div className="mt-auto pt-4">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-slate-900 dark:text-white">
              {formatINR(product.price)}
            </span>
            {product.compareAtPrice > product.price && (
              <span className="text-xs text-slate-400 line-through">
                {formatINR(product.compareAtPrice)}
              </span>
            )}
          </div>

          {error && (
            <p className="mt-1.5 flex items-center gap-1 text-xs text-rose-600">
              <AlertCircle className="h-3.5 w-3.5" /> {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleAdd}
            disabled={available === 0 || adding}
            className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
              added
                ? 'bg-emerald-600 text-white'
                : available === 0
                ? 'cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                : 'bg-slate-900 text-white hover:bg-brand-600 dark:bg-slate-800 dark:hover:bg-brand-500'
            }`}
          >
            {added ? (
              <>
                <Check className="h-3.5 w-3.5" /> Added to Cart
              </>
            ) : available === 0 ? (
              'Out of Stock'
            ) : (
              <>
                <ShoppingBag className="h-3.5 w-3.5" /> {adding ? 'Adding...' : 'Add to Cart'}
              </>
            )}
          </button>
        </div>
      </div>
    </Link>
  );
}
