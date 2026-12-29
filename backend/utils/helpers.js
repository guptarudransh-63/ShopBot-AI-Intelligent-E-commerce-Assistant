const crypto = require('crypto');

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function generateCode(prefix) {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function calculateTaxAndShipping(subtotalAfterDiscount) {
  const taxable = Math.max(0, roundMoney(subtotalAfterDiscount));
  const taxAmount = roundMoney(taxable * 0.18); // 18% GST demo calculation
  const shippingAmount = taxable === 0 ? 0 : taxable >= 999 ? 0 : 99;
  return { taxAmount, shippingAmount };
}

function escapeRegex(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeProductCard(p) {
  if (!p) return null;
  const stock = Number(p.stock || 0);
  const reservedStock = Number(p.reservedStock || 0);
  const availableStock = Math.max(0, stock - reservedStock);
  return {
    _id: String(p._id),
    title: p.title,
    slug: p.slug,
    sku: p.sku,
    brand: p.brand,
    category: p.category && typeof p.category === 'object' ? { _id: String(p.category._id), name: p.category.name, slug: p.category.slug } : p.category,
    price: p.price,
    compareAtPrice: p.compareAtPrice || null,
    discountPercent: p.compareAtPrice && p.compareAtPrice > p.price ? Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100) : 0,
    image: (p.images && p.images[0]) || '',
    stock,
    reservedStock,
    availableStock,
    inStock: availableStock > 0,
    ratingAvg: p.ratingAvg || 0,
    ratingCount: p.ratingCount || 0,
    soldCount: p.soldCount || 0,
    shortDescription: p.shortDescription || '',
  };
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = {
  slugify,
  generateCode,
  formatINR,
  roundMoney,
  calculateTaxAndShipping,
  escapeRegex,
  serializeProductCard,
  asyncHandler,
};
