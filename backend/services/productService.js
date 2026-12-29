const mongoose = require('mongoose');
const { Product, Category, Review, Order } = require('../models');
const { slugify, escapeRegex, serializeProductCard } = require('../utils/helpers');
const { NotFoundError, BadRequestError, ConflictError } = require('../utils/errors');

async function resolveCategoryId(categoryInput) {
  if (!categoryInput) return null;
  if (mongoose.Types.ObjectId.isValid(categoryInput)) return categoryInput;
  const rx = new RegExp(`^${escapeRegex(categoryInput)}$`, 'i');
  const cat = await Category.findOne({ $or: [{ slug: rx }, { name: rx }] });
  if (cat) return cat._id;
  // Partial match
  const partialRx = new RegExp(escapeRegex(categoryInput), 'i');
  const partialCat = await Category.findOne({ $or: [{ slug: partialRx }, { name: partialRx }] });
  return partialCat ? partialCat._id : null;
}

async function searchProducts({
  q,
  category,
  brand,
  minPrice,
  maxPrice,
  minRating,
  inStock,
  featured,
  trending,
  sort = 'relevance',
  page = 1,
  limit = 12,
  includeInactive = false,
} = {}) {
  const filter = {};
  if (!includeInactive) {
    filter.isActive = true;
  }

  if (q && String(q).trim()) {
    const queryStr = String(q).trim();
    const rx = new RegExp(escapeRegex(queryStr), 'i');
    const tokens = queryStr
      .split(/\s+/)
      .filter((t) => t.length >= 2)
      .slice(0, 6);
    const tokenConds = tokens.map((t) => {
      const trx = new RegExp(escapeRegex(t), 'i');
      return { $or: [{ title: trx }, { brand: trx }, { shortDescription: trx }, { description: trx }, { tags: trx }] };
    });

    if (tokenConds.length > 1) {
      filter.$or = [
        { title: rx },
        { description: rx },
        { brand: rx },
        { tags: rx },
        { $and: tokenConds },
      ];
    } else {
      filter.$or = [{ title: rx }, { shortDescription: rx }, { description: rx }, { brand: rx }, { tags: rx }];
    }
  }

  if (category) {
    const catId = await resolveCategoryId(category);
    if (!catId) {
      return {
        items: [],
        pagination: { total: 0, page: Number(page) || 1, limit: Number(limit) || 12, totalPages: 0 },
      };
    }
    filter.category = catId;
  }

  if (brand && String(brand).trim()) {
    filter.brand = new RegExp(escapeRegex(String(brand).trim()), 'i');
  }

  if (minPrice !== undefined && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
    filter.price = { ...(filter.price || {}), $gte: Number(minPrice) };
  }
  if (maxPrice !== undefined && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
    filter.price = { ...(filter.price || {}), $lte: Number(maxPrice) };
  }
  if (minRating !== undefined && minRating !== '' && !Number.isNaN(Number(minRating))) {
    filter.ratingAvg = { $gte: Number(minRating) };
  }
  if (featured === true || featured === 'true') {
    filter.isFeatured = true;
  }
  if (trending === true || trending === 'true') {
    filter.isTrending = true;
  }
  if (inStock === true || inStock === 'true') {
    filter.$expr = { $gt: [{ $subtract: ['$stock', '$reservedStock'] }, 0] };
  }

  const sortMap = {
    relevance: { isFeatured: -1, soldCount: -1, ratingAvg: -1 },
    price_asc: { price: 1, soldCount: -1 },
    price_desc: { price: -1, soldCount: -1 },
    rating: { ratingAvg: -1, ratingCount: -1 },
    bestselling: { soldCount: -1, ratingAvg: -1 },
    newest: { createdAt: -1 },
  };
  const sortObj = sortMap[sort] || sortMap.relevance;

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 12));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    Product.find(filter).populate('category', 'name slug icon').sort(sortObj).skip(skip).limit(safeLimit),
    Product.countDocuments(filter),
  ]);

  return {
    items: items.map((doc) => doc.toJSON()),
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

async function getProductByIdOrSlug(idOrSlug) {
  let product = null;
  if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
    product = await Product.findById(idOrSlug).populate('category', 'name slug icon description');
  }
  if (!product) {
    product = await Product.findOne({ slug: String(idOrSlug).toLowerCase().trim() }).populate('category', 'name slug icon description');
  }
  if (!product) {
    const rx = new RegExp(escapeRegex(String(idOrSlug).trim()), 'i');
    product = await Product.findOne({ title: rx, isActive: true }).populate('category', 'name slug icon description');
  }
  if (!product) throw new NotFoundError('Product not found');
  return product;
}

async function createProduct(data) {
  const category = await Category.findById(data.category);
  if (!category) throw new BadRequestError('Referenced category does not exist');

  const slug = data.slug ? slugify(data.slug) : `${slugify(data.title)}-${Math.random().toString(36).slice(2, 6)}`;
  const existingSku = await Product.findOne({ sku: data.sku.toUpperCase() });
  if (existingSku) throw new ConflictError('A product with this SKU already exists');

  const product = await Product.create({
    ...data,
    sku: data.sku.toUpperCase(),
    slug,
  });
  return product.populate('category', 'name slug icon');
}

async function updateProduct(productId, data) {
  if (data.category) {
    const category = await Category.findById(data.category);
    if (!category) throw new BadRequestError('Referenced category does not exist');
  }
  if (data.sku) data.sku = data.sku.toUpperCase();
  if (data.slug) data.slug = slugify(data.slug);

  const product = await Product.findByIdAndUpdate(productId, { $set: data }, { new: true, runValidators: true }).populate(
    'category',
    'name slug icon'
  );
  if (!product) throw new NotFoundError('Product not found');
  return product;
}

async function deleteProduct(productId) {
  const product = await Product.findByIdAndDelete(productId);
  if (!product) throw new NotFoundError('Product not found');
  return product;
}

async function addReview({ productId, userId, rating, title, comment }) {
  const product = await Product.findById(productId);
  if (!product) throw new NotFoundError('Product not found');

  const verifiedOrder = await Order.findOne({
    user: userId,
    'items.product': productId,
    status: { $in: ['confirmed', 'processing', 'shipped', 'delivered'] },
  });

  const existing = await Review.findOne({ product: productId, user: userId });
  let review;
  if (existing) {
    existing.rating = rating;
    existing.title = title;
    existing.comment = comment;
    existing.isVerifiedPurchase = Boolean(verifiedOrder);
    review = await existing.save();
  } else {
    review = await Review.create({
      product: productId,
      user: userId,
      order: verifiedOrder ? verifiedOrder._id : null,
      rating,
      title,
      comment,
      isVerifiedPurchase: Boolean(verifiedOrder),
    });
  }

  await recalculateProductRating(productId);
  return review.populate('user', 'name avatar');
}

async function recalculateProductRating(productId) {
  const stats = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(productId), isActive: true } },
    {
      $group: {
        _id: '$product',
        avg: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);

  const ratingAvg = stats.length ? Math.round(stats[0].avg * 10) / 10 : 0;
  const ratingCount = stats.length ? stats[0].count : 0;
  await Product.findByIdAndUpdate(productId, { $set: { ratingAvg, ratingCount } });
}

async function getRecommendations({ user, category, maxPrice, limit = 6 } = {}) {
  const filter = { isActive: true };
  if (category) {
    const catId = await resolveCategoryId(category);
    if (catId) filter.category = catId;
  } else if (user?.preferences?.categories?.length) {
    const cats = await Category.find({
      $or: [
        { slug: { $in: user.preferences.categories.map((c) => c.toLowerCase()) } },
        { name: { $in: user.preferences.categories.map((c) => new RegExp(escapeRegex(c), 'i')) } },
      ],
    });
    if (cats.length) filter.category = { $in: cats.map((c) => c._id) };
  }

  const budget = maxPrice || user?.preferences?.budgetMax;
  if (budget && Number(budget) > 0) {
    filter.price = { $lte: Number(budget) };
  }
  filter.$expr = { $gt: [{ $subtract: ['$stock', '$reservedStock'] }, 0] };

  let products = await Product.find(filter)
    .populate('category', 'name slug icon')
    .sort({ ratingAvg: -1, soldCount: -1 })
    .limit(limit);

  // Fallback to top-rated in-stock products if preferences returned too few
  if (products.length < Math.min(3, limit)) {
    products = await Product.find({
      isActive: true,
      $expr: { $gt: [{ $subtract: ['$stock', '$reservedStock'] }, 0] },
      ...(budget ? { price: { $lte: Number(budget) } } : {}),
    })
      .populate('category', 'name slug icon')
      .sort({ isTrending: -1, ratingAvg: -1, soldCount: -1 })
      .limit(limit);
  }

  return products.map(serializeProductCard);
}

async function compareProducts(identifiers = []) {
  if (!Array.isArray(identifiers) || identifiers.length < 2) {
    throw new BadRequestError('Provide at least 2 products to compare');
  }
  const unique = identifiers.slice(0, 4);
  const products = [];
  for (const id of unique) {
    try {
      const p = await getProductByIdOrSlug(id);
      if (!products.some((existing) => String(existing._id) === String(p._id))) {
        products.push(p);
      }
    } catch {
      // Skip unresolved item
    }
  }
  if (products.length < 2) {
    throw new NotFoundError('Could not find at least two matching products to compare');
  }

  const specKeys = [...new Set(products.flatMap((p) => Object.keys(p.specs || {})))];
  return {
    products: products.map((p) => ({
      ...serializeProductCard(p),
      specs: p.specs || {},
    })),
    specKeys,
    winnerByPrice: products.reduce((a, b) => (a.price <= b.price ? a : b)).title,
    winnerByRating: products.reduce((a, b) => (a.ratingAvg >= b.ratingAvg ? a : b)).title,
  };
}

module.exports = {
  resolveCategoryId,
  searchProducts,
  getProductByIdOrSlug,
  createProduct,
  updateProduct,
  deleteProduct,
  addReview,
  recalculateProductRating,
  getRecommendations,
  compareProducts,
};
