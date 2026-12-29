const mongoose = require('mongoose');
const { DraftOrder, Order, Product, Coupon, InventoryReservation } = require('../models');
const { withOptionalTransaction } = require('../config/db');
const env = require('../config/env');
const { buildCartSummary, clearCart } = require('./cartService');
const { reserveStockForItems, commitReservations, releaseDraftReservations, releaseExpiredReservations } = require('./inventoryService');
const { generateCode, roundMoney } = require('../utils/helpers');
const { BadRequestError, ConflictError, ForbiddenError, NotFoundError } = require('../utils/errors');

/**
 * Step 1 of checkout: Creates a DraftOrder and atomically reserves stock for
 * RESERVATION_TTL_MINUTES. Prices, coupons, taxes, and totals are always computed
 * server-side from MongoDB.
 */
async function createDraftOrder({ userId, customerInfo, shippingAddress, paymentMethod = 'mock_card', couponCode = null, notes = '' }) {
  // Proactively release any expired reservations first so fresh stock is freed
  await releaseExpiredReservations();

  const cartSummary = await buildCartSummary(userId);
  if (!cartSummary.items || cartSummary.items.length === 0) {
    throw new BadRequestError('Your shopping cart is empty');
  }
  if (cartSummary.hasStockIssues) {
    throw new ConflictError('Some items in your cart exceed available stock. Please update quantities first.');
  }

  const effectiveCoupon = couponCode || cartSummary.coupon?.code || null;
  let discountAmount = cartSummary.discountAmount;
  let finalCouponCode = cartSummary.coupon?.code || null;

  if (effectiveCoupon && effectiveCoupon !== finalCouponCode) {
    const { validateAndCalculateCoupon } = require('./cartService');
    const couponResult = await validateAndCalculateCoupon(effectiveCoupon, cartSummary.subtotal);
    discountAmount = couponResult.discountAmount;
    finalCouponCode = couponResult.coupon.code;
  }

  const { calculateTaxAndShipping } = require('../utils/helpers');
  const { taxAmount, shippingAmount } = calculateTaxAndShipping(cartSummary.subtotal - discountAmount);
  const totalAmount = roundMoney(Math.max(0, cartSummary.subtotal - discountAmount + taxAmount + shippingAmount));

  const expiresAt = new Date(Date.now() + env.reservationTtlMinutes * 60 * 1000);
  const draftItems = cartSummary.items.map((item) => ({
    product: new mongoose.Types.ObjectId(item.product._id),
    title: item.product.title,
    sku: item.product.sku,
    image: item.product.image,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    lineTotal: item.lineTotal,
  }));

  return withOptionalTransaction(async (session) => {
    const [draft] = await DraftOrder.create(
      [
        {
          draftNumber: generateCode('DRF'),
          user: userId,
          items: draftItems,
          subtotal: cartSummary.subtotal,
          discountAmount,
          couponCode: finalCouponCode,
          taxAmount,
          shippingAmount,
          totalAmount,
          customerInfo,
          shippingAddress,
          paymentMethod,
          status: 'active',
          expiresAt,
          notes,
        },
      ],
      session ? { session } : {}
    );

    try {
      const reservations = await reserveStockForItems({
        items: draftItems,
        draftOrderId: draft._id,
        userId,
        expiresAt,
        session,
      });

      draft.reservationIds = reservations.map((r) => r._id);
      await draft.save(session ? { session } : {});
      return draft;
    } catch (err) {
      if (!session) {
        await DraftOrder.findByIdAndDelete(draft._id);
      }
      throw err;
    }
  });
}

/**
 * Step 2 of checkout: Idempotently confirms a DraftOrder into an Order.
 * Repeated requests with the same `idempotencyKey` OR for an already-confirmed
 * draftOrder ALWAYS return the original Order with `idempotentReplay: true` and
 * never create duplicate orders or double-decrement inventory.
 */
async function confirmOrder({ userId, draftOrderId, idempotencyKey, paymentMethod }) {
  if (!idempotencyKey || String(idempotencyKey).trim().length < 8) {
    throw new BadRequestError('A valid idempotencyKey (min 8 chars) is required');
  }
  const cleanKey = String(idempotencyKey).trim();

  // Fast idempotency check by key
  const existingByKey = await Order.findOne({ idempotencyKey: cleanKey });
  if (existingByKey) {
    if (String(existingByKey.user) !== String(userId)) {
      throw new ForbiddenError('Idempotency key belongs to another user');
    }
    return { order: existingByKey, idempotentReplay: true };
  }

  // Check draft order status
  const draftCheck = await DraftOrder.findById(draftOrderId);
  if (!draftCheck) throw new NotFoundError('Draft order not found');
  if (String(draftCheck.user) !== String(userId)) {
    throw new ForbiddenError('You cannot confirm another user’s draft order');
  }
  if (draftCheck.status === 'confirmed' && draftCheck.confirmedOrder) {
    const existingOrder = await Order.findById(draftCheck.confirmedOrder);
    if (existingOrder) {
      return { order: existingOrder, idempotentReplay: true };
    }
  }
  if (draftCheck.status === 'expired' || draftCheck.expiresAt <= new Date()) {
    await releaseDraftReservations(draftCheck._id, 'expired');
    await DraftOrder.findOneAndUpdate({ _id: draftCheck._id, status: 'active' }, { $set: { status: 'expired' } });
    throw new ConflictError('Your checkout reservation has expired. Please start checkout again.');
  }
  if (draftCheck.status !== 'active') {
    throw new ConflictError(`Draft order cannot be confirmed (status: ${draftCheck.status})`);
  }

  try {
    const result = await withOptionalTransaction(async (session) => {
      // Atomic claim prevents concurrent double-confirm races even without transactions
      const claimedDraft = await DraftOrder.findOneAndUpdate(
        {
          _id: draftOrderId,
          user: userId,
          status: 'active',
          expiresAt: { $gt: new Date() },
        },
        {
          $set: {
            status: 'confirmed',
            idempotencyKey: cleanKey,
          },
        },
        { new: true, ...(session ? { session } : {}) }
      );

      if (!claimedDraft) {
        const refetched = await DraftOrder.findById(draftOrderId, null, session ? { session } : {});
        if (refetched?.status === 'confirmed' && refetched.confirmedOrder) {
          const existing = await Order.findById(refetched.confirmedOrder, null, session ? { session } : {});
          if (existing) return { order: existing, idempotentReplay: true };
        }
        throw new ConflictError('Draft order is already being processed, expired, or cancelled.');
      }

      const method = paymentMethod || claimedDraft.paymentMethod || 'mock_card';
      const isCod = method === 'mock_cod';

      const [order] = await Order.create(
        [
          {
            orderNumber: generateCode('ORD'),
            idempotencyKey: cleanKey,
            user: userId,
            draftOrder: claimedDraft._id,
            items: claimedDraft.items,
            subtotal: claimedDraft.subtotal,
            discountAmount: claimedDraft.discountAmount,
            couponCode: claimedDraft.couponCode,
            taxAmount: claimedDraft.taxAmount,
            shippingAmount: claimedDraft.shippingAmount,
            totalAmount: claimedDraft.totalAmount,
            customerInfo: claimedDraft.customerInfo,
            shippingAddress: claimedDraft.shippingAddress,
            payment: {
              method,
              provider: 'mock_demo_provider',
              isMock: true,
              status: isCod ? 'cod_pending' : 'paid_mock',
              transactionRef: isCod ? '' : generateCode('MOCKPAY'),
              paidAt: isCod ? null : new Date(),
            },
            status: 'confirmed',
            timeline: [
              {
                status: 'confirmed',
                note: isCod
                  ? 'Order confirmed with Mock Cash on Delivery (demo mode — not a real charge).'
                  : 'Order confirmed with Mock Demo Payment Provider (not a real financial transaction).',
                actor: userId,
                actorRole: 'customer',
                timestamp: new Date(),
              },
            ],
            notes: claimedDraft.notes || '',
          },
        ],
        session ? { session } : {}
      );

      try {
        await commitReservations({ draftOrderId: claimedDraft._id, orderId: order._id, session });
      } catch (commitErr) {
        if (!session) {
          await Order.findByIdAndDelete(order._id);
          await DraftOrder.findByIdAndUpdate(claimedDraft._id, {
            $set: { status: 'active', idempotencyKey: null },
          });
        }
        throw commitErr;
      }

      claimedDraft.confirmedOrder = order._id;
      await claimedDraft.save(session ? { session } : {});

      if (claimedDraft.couponCode) {
        await Coupon.updateOne(
          { code: claimedDraft.couponCode },
          { $inc: { usedCount: 1 } },
          session ? { session } : {}
        );
      }

      await clearCart(userId, session);
      return { order, idempotentReplay: false };
    });

    return result;
  } catch (err) {
    // Handle unique index race on idempotencyKey
    if (err.code === 11000 && err.keyPattern?.idempotencyKey) {
      const winner = await Order.findOne({ idempotencyKey: cleanKey });
      if (winner && String(winner.user) === String(userId)) {
        return { order: winner, idempotentReplay: true };
      }
    }
    throw err;
  }
}

async function cancelDraftOrder(userId, draftOrderId) {
  const draft = await DraftOrder.findOne({ _id: draftOrderId, user: userId });
  if (!draft) throw new NotFoundError('Draft order not found');
  if (draft.status !== 'active') {
    throw new ConflictError(`Draft order cannot be cancelled (status: ${draft.status})`);
  }

  await releaseDraftReservations(draft._id, 'released');
  draft.status = 'cancelled';
  await draft.save();
  return draft;
}

const VALID_TRANSITIONS = {
  confirmed: ['processing', 'shipped', 'cancelled', 'refund_requested'],
  processing: ['shipped', 'cancelled', 'refund_requested'],
  shipped: ['delivered', 'refund_requested'],
  delivered: ['refund_requested'],
  refund_requested: ['refunded', 'delivered', 'confirmed'],
  cancelled: [],
  refunded: [],
};

async function updateOrderStatus({ orderId, status, note = '', trackingNumber, carrier, actor, actorRole }) {
  const order = await Order.findById(orderId);
  if (!order) throw new NotFoundError('Order not found');

  const allowedNext = VALID_TRANSITIONS[order.status] || [];
  if (status !== order.status && !allowedNext.includes(status) && actorRole !== 'admin') {
    throw new BadRequestError(`Cannot transition order from "${order.status}" to "${status}"`);
  }

  // Restock on cancellation if transitioning from non-cancelled/non-refunded state
  if ((status === 'cancelled' || status === 'refunded') && !['cancelled', 'refunded'].includes(order.status)) {
    for (const item of order.items) {
      await Product.updateOne(
        { _id: item.product },
        { $inc: { stock: item.quantity, soldCount: -Math.min(item.quantity, 0) } }
      );
    }
    if (status === 'refunded' && order.payment.status === 'paid_mock') {
      order.payment.status = 'refunded_mock';
    }
  }

  order.status = status;
  if (trackingNumber !== undefined) order.trackingNumber = trackingNumber;
  if (carrier !== undefined) order.carrier = carrier;
  order.timeline.push({
    status,
    note: note || `Order status updated to ${status}`,
    actor: actor || null,
    actorRole: actorRole || 'admin',
    timestamp: new Date(),
  });

  await order.save();
  return order;
}

async function requestRefund({ orderId, userId, reason }) {
  const order = await Order.findById(orderId);
  if (!order) throw new NotFoundError('Order not found');
  if (String(order.user) !== String(userId)) {
    throw new ForbiddenError('You can only request refunds for your own orders');
  }
  if (!['confirmed', 'processing', 'shipped', 'delivered'].includes(order.status)) {
    throw new ConflictError(`Order in status "${order.status}" is not eligible for a refund request`);
  }

  order.status = 'refund_requested';
  order.refundRequest = {
    reason,
    status: 'requested',
    requestedAt: new Date(),
    reviewedAt: null,
    reviewedBy: null,
    adminNote: '',
  };
  order.timeline.push({
    status: 'refund_requested',
    note: `Refund requested: ${reason}`,
    actor: userId,
    actorRole: 'customer',
    timestamp: new Date(),
  });

  await order.save();
  return order;
}

async function reviewRefund({ orderId, decision, adminNote = '', adminId }) {
  const order = await Order.findById(orderId);
  if (!order) throw new NotFoundError('Order not found');
  if (order.refundRequest?.status !== 'requested') {
    throw new ConflictError('No pending refund request on this order');
  }

  order.refundRequest.status = decision;
  order.refundRequest.reviewedAt = new Date();
  order.refundRequest.reviewedBy = adminId;
  order.refundRequest.adminNote = adminNote;

  if (decision === 'approved') {
    order.status = 'refunded';
    if (order.payment.status === 'paid_mock') {
      order.payment.status = 'refunded_mock';
    }
    for (const item of order.items) {
      await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } });
    }
  } else {
    order.status = 'delivered';
  }

  order.timeline.push({
    status: order.status,
    note: `Refund ${decision}${adminNote ? `: ${adminNote}` : ''}`,
    actor: adminId,
    actorRole: 'admin',
    timestamp: new Date(),
  });

  await order.save();
  return order;
}

async function getReservationsSummary() {
  return InventoryReservation.find({ status: 'active' })
    .populate('product', 'title sku stock reservedStock')
    .populate('user', 'name email')
    .sort({ expiresAt: 1 })
    .limit(50);
}

module.exports = {
  createDraftOrder,
  confirmOrder,
  cancelDraftOrder,
  updateOrderStatus,
  requestRefund,
  reviewRefund,
  getReservationsSummary,
};
