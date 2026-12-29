const { Cart, Product, Coupon } = require('../models');
const { BadRequestError, NotFoundError } = require('../utils/errors');
const { roundMoney, calculateTaxAndShipping } = require('../utils/helpers');

async function validateAndCalculateCoupon(code, subtotal) {
  if (!code) return { coupon: null, discountAmount: 0 };
  const normalized = String(code).trim().toUpperCase();
  const coupon = await Coupon.findOne({ code: normalized, isActive: true });
  if (!coupon) {
    throw new BadRequestError(`Coupon "${normalized}" is invalid or inactive`);
  }
  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    throw new BadRequestError(`Coupon "${normalized}" has expired`);
  }
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    throw new BadRequestError(`Coupon "${normalized}" usage limit has been reached`);
  }
  if (subtotal < coupon.minOrderAmount) {
    throw new BadRequestError(`Minimum order amount of ₹${coupon.minOrderAmount} required for "${normalized}"`);
  }

  let discount = 0;
  if (coupon.discountType === 'percent') {
    discount = (subtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscountAmount) {
      discount = Math.min(discount, coupon.maxDiscountAmount);
    }
  } else {
    discount = coupon.discountValue;
  }

  return {
    coupon,
    discountAmount: Math.min(roundMoney(subtotal), roundMoney(discount)),
  };
}

async function getOrCreateCart(userId) {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }
  return cart;
}

async function buildCartSummary(userId) {
  const cart = await getOrCreateCart(userId);
  await cart.populate({
    path: 'items.product',
    populate: { path: 'category', select: 'name slug' },
  });

  const validItems = [];
  let subtotal = 0;
  let itemCount = 0;

  for (const item of cart.items) {
    const product = item.product;
    if (!product || !product.isActive) continue;
    const availableStock = Math.max(0, (product.stock || 0) - (product.reservedStock || 0));
    const unitPrice = product.price; // Always authoritative DB price
    const lineTotal = roundMoney(unitPrice * item.quantity);
    subtotal += lineTotal;
    itemCount += item.quantity;

    validItems.push({
      _id: String(item._id),
      product: {
        _id: String(product._id),
        title: product.title,
        slug: product.slug,
        sku: product.sku,
        brand: product.brand,
        price: product.price,
        compareAtPrice: product.compareAtPrice,
        image: (product.images && product.images[0]) || '',
        stock: product.stock,
        reservedStock: product.reservedStock,
        availableStock,
        inStock: availableStock > 0,
      },
      quantity: item.quantity,
      unitPrice,
      lineTotal,
      stockIssue: item.quantity > availableStock ? (availableStock === 0 ? 'Out of stock' : `Only ${availableStock} left`) : null,
    });
  }

  subtotal = roundMoney(subtotal);
  let discountAmount = 0;
  let appliedCoupon = null;
  let couponError = null;

  if (cart.couponCode && subtotal > 0) {
    try {
      const result = await validateAndCalculateCoupon(cart.couponCode, subtotal);
      discountAmount = result.discountAmount;
      appliedCoupon = {
        code: result.coupon.code,
        description: result.coupon.description,
        discountType: result.coupon.discountType,
        discountValue: result.coupon.discountValue,
      };
    } catch (err) {
      couponError = err.message;
      cart.couponCode = null;
      await cart.save();
    }
  }

  const { taxAmount, shippingAmount } = calculateTaxAndShipping(subtotal - discountAmount);
  const totalAmount = roundMoney(Math.max(0, subtotal - discountAmount + taxAmount + shippingAmount));

  return {
    _id: String(cart._id),
    items: validItems,
    itemCount,
    subtotal,
    discountAmount,
    coupon: appliedCoupon,
    couponError,
    taxAmount,
    shippingAmount,
    totalAmount,
    hasStockIssues: validItems.some((i) => Boolean(i.stockIssue)),
  };
}

async function addItemToCart(userId, productId, quantity = 1) {
  const qty = Math.max(1, Math.min(20, Number(quantity) || 1));
  const product = await Product.findById(productId);
  if (!product || !product.isActive) {
    throw new NotFoundError('Product not found or unavailable');
  }

  const available = Math.max(0, (product.stock || 0) - (product.reservedStock || 0));
  const cart = await getOrCreateCart(userId);
  const existingIdx = cart.items.findIndex((i) => String(i.product) === String(productId));
  const targetQty = existingIdx >= 0 ? cart.items[existingIdx].quantity + qty : qty;

  if (targetQty > available) {
    throw new BadRequestError(
      available === 0
        ? `"${product.title}" is currently out of stock`
        : `Only ${available} unit(s) of "${product.title}" are available right now`
    );
  }

  if (existingIdx >= 0) {
    cart.items[existingIdx].quantity = targetQty;
    cart.items[existingIdx].priceSnapshot = product.price;
  } else {
    cart.items.push({
      product: product._id,
      quantity: targetQty,
      priceSnapshot: product.price,
    });
  }

  await cart.save();
  return buildCartSummary(userId);
}

async function updateCartItem(userId, itemId, quantity) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
    throw new BadRequestError('Quantity must be an integer between 1 and 20');
  }
  const cart = await getOrCreateCart(userId);
  const item = cart.items.id(itemId);
  if (!item) throw new NotFoundError('Cart item not found');

  const product = await Product.findById(item.product);
  if (!product || !product.isActive) throw new NotFoundError('Product no longer available');

  const available = Math.max(0, (product.stock || 0) - (product.reservedStock || 0));
  if (qty > available) {
    throw new BadRequestError(`Only ${available} unit(s) of "${product.title}" are currently available`);
  }

  item.quantity = qty;
  item.priceSnapshot = product.price;
  await cart.save();
  return buildCartSummary(userId);
}

async function removeCartItem(userId, itemId) {
  const cart = await getOrCreateCart(userId);
  cart.items = cart.items.filter((i) => String(i._id) !== String(itemId) && String(i.product) !== String(itemId));
  await cart.save();
  return buildCartSummary(userId);
}

async function applyCoupon(userId, code) {
  const summary = await buildCartSummary(userId);
  if (summary.items.length === 0) {
    throw new BadRequestError('Cannot apply a coupon to an empty cart');
  }
  await validateAndCalculateCoupon(code, summary.subtotal);
  const cart = await getOrCreateCart(userId);
  cart.couponCode = String(code).trim().toUpperCase();
  await cart.save();
  return buildCartSummary(userId);
}

async function removeCoupon(userId) {
  const cart = await getOrCreateCart(userId);
  cart.couponCode = null;
  await cart.save();
  return buildCartSummary(userId);
}

async function clearCart(userId, session = null) {
  const query = Cart.findOneAndUpdate({ user: userId }, { $set: { items: [], couponCode: null } }, { new: true });
  if (session) query.session(session);
  return query;
}

module.exports = {
  validateAndCalculateCoupon,
  getOrCreateCart,
  buildCartSummary,
  addItemToCart,
  updateCartItem,
  removeCartItem,
  applyCoupon,
  removeCoupon,
  clearCart,
};
