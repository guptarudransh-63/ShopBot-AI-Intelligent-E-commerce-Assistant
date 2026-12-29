import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Star, ShoppingBag, Sparkles, CheckCircle2, ShieldCheck, Truck, Minus, Plus } from 'lucide-react';
import { productApi } from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { formatDate, formatINR, resolveImageUrl } from '../utils/format';

export function ProductDetailPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isAuthenticated } = useAuth();
  const { setIsOpen, sendMessage } = useChat();

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [selectedImage, setSelectedImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Review form
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = () => {
    setLoading(true);
    productApi
      .get(idOrSlug)
      .then((d) => {
        setProduct(d.product);
        setReviews(d.reviews || []);
        setSelectedImage(0);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProduct();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idOrSlug]);

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      await addToCart(product._id, qty);
      setNotice(`Added ${qty} × ${product.title} to your cart!`);
      setTimeout(() => setNotice(''), 3000);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAskAI = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setIsOpen(true);
    await sendMessage(`Tell me about ${product.title} and check its current stock`);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setSubmittingReview(true);
    try {
      await productApi.addReview(product._id, { rating, title, comment });
      setTitle('');
      setComment('');
      loadProduct();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) return <LoadingSpinner fullScreen />;
  if (!product) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">Product Not Found</h1>
        <p className="mt-2 text-sm text-slate-500">{error || 'This product may have been removed.'}</p>
        <Link to="/products" className="btn-primary mt-6">Back to Catalog</Link>
      </div>
    );
  }

  const images = product.images?.length ? product.images : [''];
  const available = product.availableStock ?? Math.max(0, product.stock - (product.reservedStock || 0));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 text-xs text-slate-500">
        <Link to="/" className="hover:text-brand-600">Home</Link> /{' '}
        <Link to="/products" className="hover:text-brand-600">Catalog</Link> /{' '}
        <span className="text-slate-900 dark:text-white">{product.title}</span>
      </div>

      <div className="grid gap-10 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6">
          <div className="card overflow-hidden bg-slate-100 dark:bg-slate-800">
            <img
              src={resolveImageUrl(images[selectedImage])}
              alt={product.title}
              className="aspect-[5/4] w-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-3">
              {images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedImage(i)}
                  className={`overflow-hidden rounded-xl border-2 transition ${
                    selectedImage === i ? 'border-brand-600' : 'border-transparent'
                  }`}
                >
                  <img src={resolveImageUrl(img)} alt="" className="h-16 w-20 object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="lg:col-span-6">
          <div className="flex items-center gap-2">
            <span className="badge bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              {product.brand}
            </span>
            <span className="text-xs text-slate-400">SKU: {product.sku}</span>
          </div>

          <h1 className="mt-3 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            {product.title}
          </h1>

          <div className="mt-3 flex items-center gap-4 text-sm">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {Number(product.ratingAvg || 4.5).toFixed(1)}
            </span>
            <span className="text-slate-400">{reviews.length || product.ratingCount || 0} reviews</span>
            <span className="text-slate-400">{product.soldCount || 0} sold</span>
          </div>

          <div className="mt-5 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {formatINR(product.price)}
            </span>
            {product.compareAtPrice > product.price && (
              <>
                <span className="text-lg text-slate-400 line-through">
                  {formatINR(product.compareAtPrice)}
                </span>
                <span className="badge bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                  Save {Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)}%
                </span>
              </>
            )}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {product.description}
          </p>

          {/* Live stock */}
          <div className="mt-5 flex items-center gap-2 text-sm">
            <span
              className={`inline-block h-2.5 w-2.5 rounded-full ${
                available > 5 ? 'bg-emerald-500' : available > 0 ? 'bg-amber-500' : 'bg-rose-500'
              }`}
            />
            <span className="font-semibold text-slate-900 dark:text-white">
              {available === 0
                ? 'Currently Out of Stock'
                : `${available} available to ship`}
            </span>
            {product.reservedStock > 0 && (
              <span className="text-xs text-slate-400">
                ({product.reservedStock} reserved in active checkouts)
              </span>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="p-2.5 text-slate-600 hover:text-slate-900 dark:text-slate-300"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, available), q + 1))}
                className="p-2.5 text-slate-600 hover:text-slate-900 dark:text-slate-300"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={available === 0}
              className="btn-primary flex-1 py-3"
            >
              <ShoppingBag className="h-4 w-4" /> {available === 0 ? 'Out of Stock' : 'Add to Cart'}
            </button>

            <button type="button" onClick={handleAskAI} className="btn-secondary py-3">
              <Sparkles className="h-4 w-4 text-brand-600" /> Ask AI
            </button>
          </div>

          {notice && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> {notice}
            </div>
          )}
          {error && (
            <div className="mt-4 rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Specs */}
          {product.specs && Object.keys(product.specs).length > 0 && (
            <div className="card mt-8 overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800">
                Technical Specifications
              </div>
              <dl className="divide-y divide-slate-100 dark:divide-slate-800">
                {Object.entries(product.specs).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 px-5 py-2.5 text-sm">
                    <dt className="capitalize text-slate-500">{k}</dt>
                    <dd className="text-right font-medium text-slate-900 dark:text-white">{String(v)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3 text-xs text-slate-500">
            <div className="card flex items-center gap-2.5 p-3">
              <Truck className="h-4 w-4 text-brand-600" /> Free shipping over ₹999
            </div>
            <div className="card flex items-center gap-2.5 p-3">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Demo stock reservation
            </div>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-14 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Customer Reviews ({reviews.length})
          </h2>
          <div className="mt-4 space-y-4">
            {reviews.length === 0 ? (
              <div className="card p-6 text-sm text-slate-500">No reviews yet. Be the first to review!</div>
            ) : (
              reviews.map((r) => (
                <div key={r._id} className="card p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">{r.user?.name || 'Customer'}</span>
                      {r.isVerifiedPurchase && (
                        <span className="badge bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          Verified Purchase
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400">{formatDate(r.createdAt)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${i < r.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                      />
                    ))}
                  </div>
                  <h4 className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">{r.title}</h4>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={handleSubmitReview} className="card space-y-4 p-6">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Write a Review</h3>
            <div>
              <label className="text-xs font-semibold text-slate-500">Rating</label>
              <select value={rating} onChange={(e) => setRating(Number(e.target.value))} className="input mt-1">
                <option value={5}>5 Stars — Excellent</option>
                <option value={4}>4 Stars — Very Good</option>
                <option value={3}>3 Stars — Good</option>
                <option value={2}>2 Stars — Fair</option>
                <option value={1}>1 Star — Poor</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Summary of your experience" className="input mt-1" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Comment</label>
              <textarea value={comment} onChange={(e) => setComment(e.target.value)} required rows={4} placeholder="Share pros, cons, and usage notes..." className="input mt-1" />
            </div>
            <button type="submit" disabled={submittingReview} className="btn-primary w-full">
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
