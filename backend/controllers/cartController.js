const cartService = require('../services/cartService');
const { Coupon } = require('../models');
const { asyncHandler } = require('../utils/helpers');

const getCart = asyncHandler(async (req, res) => {
  const cart = await cartService.buildCartSummary(req.user._id);
  res.json({ success: true, data: { cart } });
});

const addItem = asyncHandler(async (req, res) => {
  const cart = await cartService.addItemToCart(req.user._id, req.body.productId, req.body.quantity);
  res.status(201).json({ success: true, data: { cart } });
});

const updateItem = asyncHandler(async (req, res) => {
  const cart = await cartService.updateCartItem(req.user._id, req.params.itemId, req.body.quantity);
  res.json({ success: true, data: { cart } });
});

const removeItem = asyncHandler(async (req, res) => {
  const cart = await cartService.removeCartItem(req.user._id, req.params.itemId);
  res.json({ success: true, data: { cart } });
});

const applyCoupon = asyncHandler(async (req, res) => {
  const cart = await cartService.applyCoupon(req.user._id, req.body.code);
  res.json({ success: true, data: { cart } });
});

const removeCoupon = asyncHandler(async (req, res) => {
  const cart = await cartService.removeCoupon(req.user._id);
  res.json({ success: true, data: { cart } });
});

const listActiveCoupons = asyncHandler(async (_req, res) => {
  const coupons = await Coupon.find({
    isActive: true,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  }).select('code description discountType discountValue minOrderAmount maxDiscountAmount expiresAt');
  res.json({ success: true, data: { coupons } });
});

module.exports = { getCart, addItem, updateItem, removeItem, applyCoupon, removeCoupon, listActiveCoupons };
