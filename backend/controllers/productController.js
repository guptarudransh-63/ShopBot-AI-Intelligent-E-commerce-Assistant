const { Category, Review } = require('../models');
const productService = require('../services/productService');
const { slugify, asyncHandler } = require('../utils/helpers');
const { logAudit } = require('../utils/audit');
const { NotFoundError, BadRequestError } = require('../utils/errors');

const listProducts = asyncHandler(async (req, res) => {
  const result = await productService.searchProducts(req.query);
  res.json({ success: true, data: result });
});

const getFeaturedAndTrending = asyncHandler(async (_req, res) => {
  const [featured, trending, deals, categories] = await Promise.all([
    productService.searchProducts({ featured: true, limit: 8, sort: 'bestselling' }),
    productService.searchProducts({ trending: true, limit: 8, sort: 'rating' }),
    productService.searchProducts({ sort: 'price_asc', inStock: true, limit: 8 }),
    Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }),
  ]);

  res.json({
    success: true,
    data: {
      featured: featured.items,
      trending: trending.items,
      deals: deals.items.filter((p) => p.compareAtPrice && p.compareAtPrice > p.price).slice(0, 6),
      categories,
    },
  });
});

const getRecommendations = asyncHandler(async (req, res) => {
  const items = await productService.getRecommendations({
    user: req.user || null,
    category: req.query.category,
    maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
    limit: Number(req.query.limit) || 6,
  });
  res.json({ success: true, data: { items } });
});

const getProduct = asyncHandler(async (req, res) => {
  const product = await productService.getProductByIdOrSlug(req.params.idOrSlug);
  const reviews = await Review.find({ product: product._id, isActive: true })
    .populate('user', 'name avatar')
    .sort({ createdAt: -1 })
    .limit(30);
  res.json({ success: true, data: { product: product.toJSON(), reviews } });
});

const compareProducts = asyncHandler(async (req, res) => {
  const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',').map((s) => s.trim()).filter(Boolean) : req.body?.identifiers;
  const result = await productService.compareProducts(ids);
  res.json({ success: true, data: result });
});

const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body);
  await logAudit({
    req,
    action: 'PRODUCT_CREATED',
    resourceType: 'Product',
    resourceId: product._id,
    details: { title: product.title, sku: product.sku, price: product.price },
  });
  res.status(201).json({ success: true, data: { product: product.toJSON() } });
});

const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(req.params.id, req.body);
  await logAudit({
    req,
    action: 'PRODUCT_UPDATED',
    resourceType: 'Product',
    resourceId: product._id,
    details: req.body,
  });
  res.json({ success: true, data: { product: product.toJSON() } });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const product = await productService.deleteProduct(req.params.id);
  await logAudit({
    req,
    action: 'PRODUCT_DELETED',
    resourceType: 'Product',
    resourceId: product._id,
    details: { title: product.title, sku: product.sku },
  });
  res.json({ success: true, data: { message: 'Product deleted', id: String(product._id) } });
});

const uploadImages = asyncHandler(async (req, res) => {
  if (!req.files || req.files.length === 0) {
    throw new BadRequestError('No image files uploaded');
  }
  const urls = req.files.map((file) => `/uploads/products/${file.filename}`);
  res.status(201).json({ success: true, data: { images: urls } });
});

const createReview = asyncHandler(async (req, res) => {
  const review = await productService.addReview({
    productId: req.params.id,
    userId: req.user._id,
    rating: req.body.rating,
    title: req.body.title,
    comment: req.body.comment,
  });
  res.status(201).json({ success: true, data: { review } });
});

const listCategories = asyncHandler(async (_req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 });
  res.json({ success: true, data: { categories } });
});

const createCategory = asyncHandler(async (req, res) => {
  const slug = req.body.slug ? slugify(req.body.slug) : slugify(req.body.name);
  const category = await Category.create({ ...req.body, slug });
  await logAudit({ req, action: 'CATEGORY_CREATED', resourceType: 'Category', resourceId: category._id });
  res.status(201).json({ success: true, data: { category } });
});

const updateCategory = asyncHandler(async (req, res) => {
  if (req.body.slug) req.body.slug = slugify(req.body.slug);
  const category = await Category.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
  if (!category) throw new NotFoundError('Category not found');
  res.json({ success: true, data: { category } });
});

module.exports = {
  listProducts,
  getFeaturedAndTrending,
  getRecommendations,
  getProduct,
  compareProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadImages,
  createReview,
  listCategories,
  createCategory,
  updateCategory,
};
