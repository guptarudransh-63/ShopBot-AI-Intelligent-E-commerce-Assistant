const mongoose = require('mongoose');

const inventoryReservationSchema = new mongoose.Schema(
  {
    draftOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'DraftOrder', required: true, index: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    quantity: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['active', 'committed', 'released', 'expired'],
      default: 'active',
      index: true,
    },
    expiresAt: { type: Date, required: true, index: true },
    releasedAt: { type: Date, default: null },
    committedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

inventoryReservationSchema.index({ status: 1, expiresAt: 1 });
inventoryReservationSchema.index({ product: 1, status: 1 });

module.exports = mongoose.model('InventoryReservation', inventoryReservationSchema);
