const { Order, DraftOrder } = require('../models');
const orderService = require('../services/orderService');
const { releaseExpiredReservations } = require('../services/inventoryService');
const { logAudit } = require('../utils/audit');
const { asyncHandler } = require('../utils/helpers');
const { ForbiddenError, NotFoundError } = require('../utils/errors');

const createDraft = asyncHandler(async (req, res) => {
  const draft = await orderService.createDraftOrder({
    userId: req.user._id,
    ...req.body,
  });
  await logAudit({
    req,
    action: 'DRAFT_ORDER_CREATED',
    resourceType: 'DraftOrder',
    resourceId: draft._id,
    details: { draftNumber: draft.draftNumber, totalAmount: draft.totalAmount, expiresAt: draft.expiresAt },
  });
  res.status(201).json({ success: true, data: { draftOrder: draft } });
});

const getMyDrafts = asyncHandler(async (req, res) => {
  await releaseExpiredReservations();
  const drafts = await DraftOrder.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(10);
  res.json({ success: true, data: { drafts } });
});

const cancelDraft = asyncHandler(async (req, res) => {
  const draft = await orderService.cancelDraftOrder(req.user._id, req.params.id);
  res.json({ success: true, data: { draftOrder: draft } });
});

const confirmOrder = asyncHandler(async (req, res) => {
  const { order, idempotentReplay } = await orderService.confirmOrder({
    userId: req.user._id,
    draftOrderId: req.body.draftOrderId,
    idempotencyKey: req.body.idempotencyKey,
    paymentMethod: req.body.paymentMethod,
  });

  if (!idempotentReplay) {
    await logAudit({
      req,
      action: 'ORDER_CONFIRMED',
      resourceType: 'Order',
      resourceId: order._id,
      details: { orderNumber: order.orderNumber, totalAmount: order.totalAmount, mockPayment: true },
    });
  }

  res.status(idempotentReplay ? 200 : 201).json({
    success: true,
    data: { order, idempotentReplay },
  });
});

const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, data: { orders } });
});

const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email phone');
  if (!order) throw new NotFoundError('Order not found');
  const isOwner = String(order.user._id || order.user) === String(req.user._id);
  if (!isOwner && !['agent', 'admin'].includes(req.user.role)) {
    throw new ForbiddenError('You do not have permission to view this order');
  }
  res.json({ success: true, data: { order } });
});

const requestRefund = asyncHandler(async (req, res) => {
  const order = await orderService.requestRefund({
    orderId: req.params.id,
    userId: req.user._id,
    reason: req.body.reason,
  });
  await logAudit({
    req,
    action: 'REFUND_REQUESTED',
    resourceType: 'Order',
    resourceId: order._id,
    details: { reason: req.body.reason },
  });
  res.json({ success: true, data: { order } });
});

const listAllOrders = asyncHandler(async (req, res) => {
  const { status, q, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (q && String(q).trim()) {
    const rx = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ orderNumber: rx }, { 'customerInfo.name': rx }, { 'customerInfo.email': rx }];
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('user', 'name email role')
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      orders,
      pagination: { total, page: safePage, limit: safeLimit, totalPages: Math.ceil(total / safeLimit) },
    },
  });
});

const updateStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updateOrderStatus({
    orderId: req.params.id,
    ...req.body,
    actor: req.user._id,
    actorRole: req.user.role,
  });
  await logAudit({
    req,
    action: 'ORDER_STATUS_UPDATED',
    resourceType: 'Order',
    resourceId: order._id,
    details: { status: req.body.status, note: req.body.note },
  });
  res.json({ success: true, data: { order } });
});

const reviewRefund = asyncHandler(async (req, res) => {
  const order = await orderService.reviewRefund({
    orderId: req.params.id,
    decision: req.body.decision,
    adminNote: req.body.adminNote,
    adminId: req.user._id,
  });
  await logAudit({
    req,
    action: 'REFUND_REVIEWED',
    resourceType: 'Order',
    resourceId: order._id,
    details: { decision: req.body.decision },
  });
  res.json({ success: true, data: { order } });
});

module.exports = {
  createDraft,
  getMyDrafts,
  cancelDraft,
  confirmOrder,
  getMyOrders,
  getOrderById,
  requestRefund,
  listAllOrders,
  updateStatus,
  reviewRefund,
};
