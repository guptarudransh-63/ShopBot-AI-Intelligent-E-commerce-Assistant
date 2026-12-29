const { Product, InventoryReservation, DraftOrder } = require('../models');
const env = require('../config/env');
const { ConflictError } = require('../utils/errors');

/**
 * Atomically reserves stock for each item inside a draft order.
 * On partial failure inside standalone mode, already-reserved items are compensated/rolled back.
 */
async function reserveStockForItems({ items, draftOrderId, userId, expiresAt, session = null }) {
  const ttlMs = env.reservationTtlMinutes * 60 * 1000;
  const expiry = expiresAt || new Date(Date.now() + ttlMs);
  const createdReservations = [];
  const incrementedProducts = [];

  try {
    for (const item of items) {
      const qty = Number(item.quantity);
      // Atomic conditional update prevents overselling under concurrent requests
      const updated = await Product.findOneAndUpdate(
        {
          _id: item.product,
          isActive: true,
          $expr: {
            $gte: [{ $subtract: ['$stock', '$reservedStock'] }, qty],
          },
        },
        { $inc: { reservedStock: qty } },
        { new: true, ...(session ? { session } : {}) }
      );

      if (!updated) {
        const productDoc = await Product.findById(item.product, null, session ? { session } : {});
        const available = productDoc ? Math.max(0, productDoc.stock - productDoc.reservedStock) : 0;
        throw new ConflictError(
          `Insufficient available stock for "${item.title || productDoc?.title || 'product'}". Requested ${qty}, available ${available}.`
        );
      }

      incrementedProducts.push({ product: item.product, quantity: qty });

      const [reservation] = await InventoryReservation.create(
        [
          {
            draftOrder: draftOrderId,
            user: userId,
            product: item.product,
            quantity: qty,
            status: 'active',
            expiresAt: expiry,
          },
        ],
        session ? { session } : {}
      );
      createdReservations.push(reservation);
    }

    return createdReservations;
  } catch (err) {
    // Manual rollback only needed if no active DB transaction handles abort
    if (!session) {
      for (const inc of incrementedProducts) {
        await Product.updateOne(
          { _id: inc.product, reservedStock: { $gte: inc.quantity } },
          { $inc: { reservedStock: -inc.quantity } }
        );
      }
      if (createdReservations.length > 0) {
        await InventoryReservation.updateMany(
          { _id: { $in: createdReservations.map((r) => r._id) } },
          { $set: { status: 'released', releasedAt: new Date() } }
        );
      }
    }
    throw err;
  }
}

/**
 * Commits active reservations when an order is confirmed:
 * Decrements both `stock` and `reservedStock`, increments `soldCount`.
 */
async function commitReservations({ draftOrderId, orderId, session = null }) {
  const reservations = await InventoryReservation.find(
    { draftOrder: draftOrderId, status: 'active' },
    null,
    session ? { session } : {}
  );

  if (reservations.length === 0) {
    throw new ConflictError('No active inventory reservations found for this draft order (it may have expired).');
  }

  for (const resv of reservations) {
    const updatedProduct = await Product.findOneAndUpdate(
      {
        _id: resv.product,
        stock: { $gte: resv.quantity },
        reservedStock: { $gte: resv.quantity },
      },
      {
        $inc: {
          stock: -resv.quantity,
          reservedStock: -resv.quantity,
          soldCount: resv.quantity,
        },
      },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!updatedProduct) {
      throw new ConflictError('Stock reconciliation conflict while confirming order. Please retry checkout.');
    }

    resv.status = 'committed';
    resv.order = orderId;
    resv.committedAt = new Date();
    await resv.save(session ? { session } : {});
  }

  return reservations;
}

/**
 * Releases active reservations for a draft order (on cancellation or expiration).
 */
async function releaseDraftReservations(draftOrderId, reasonStatus = 'released', session = null) {
  const reservations = await InventoryReservation.find(
    { draftOrder: draftOrderId, status: 'active' },
    null,
    session ? { session } : {}
  );

  let releasedCount = 0;
  for (const resv of reservations) {
    const marked = await InventoryReservation.findOneAndUpdate(
      { _id: resv._id, status: 'active' },
      { $set: { status: reasonStatus, releasedAt: new Date() } },
      { new: true, ...(session ? { session } : {}) }
    );
    if (!marked) continue;

    await Product.updateOne(
      { _id: resv.product, reservedStock: { $gte: resv.quantity } },
      { $inc: { reservedStock: -resv.quantity } },
      session ? { session } : {}
    );
    releasedCount += 1;
  }

  return releasedCount;
}

/**
 * Sweeps expired active inventory reservations and marks their draft orders expired.
 * Safe to invoke concurrently (atomic status transition).
 */
async function releaseExpiredReservations() {
  const now = new Date();
  const expiredReservations = await InventoryReservation.find({
    status: 'active',
    expiresAt: { $lte: now },
  }).limit(100);

  let releasedCount = 0;
  const affectedDrafts = new Set();

  for (const resv of expiredReservations) {
    const claimed = await InventoryReservation.findOneAndUpdate(
      { _id: resv._id, status: 'active' },
      { $set: { status: 'expired', releasedAt: now } },
      { new: true }
    );
    if (!claimed) continue;

    await Product.updateOne(
      { _id: claimed.product, reservedStock: { $gte: claimed.quantity } },
      { $inc: { reservedStock: -claimed.quantity } }
    );
    releasedCount += 1;
    affectedDrafts.add(String(claimed.draftOrder));
  }

  if (affectedDrafts.size > 0) {
    await DraftOrder.updateMany(
      { _id: { $in: [...affectedDrafts] }, status: 'active' },
      { $set: { status: 'expired' } }
    );
  }

  return { releasedCount, expiredDraftCount: affectedDrafts.size };
}

module.exports = {
  reserveStockForItems,
  commitReservations,
  releaseDraftReservations,
  releaseExpiredReservations,
};
