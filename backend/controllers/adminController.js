const { User, Coupon, AuditLog, Order, Conversation } = require('../models');
const { getAdminDashboardAnalytics } = require('../services/analyticsService');
const { releaseExpiredReservations } = require('../services/inventoryService');
const { getReservationsSummary } = require('../services/orderService');
const { asyncHandler } = require('../utils/helpers');
const { logAudit } = require('../utils/audit');
const { NotFoundError, BadRequestError } = require('../utils/errors');

const getDashboard = asyncHandler(async (req, res) => {
  const days = Math.min(365, Math.max(7, Number(req.query.days) || 30));
  const analytics = await getAdminDashboardAnalytics(days);
  res.json({ success: true, data: analytics });
});

const listCustomers = asyncHandler(async (req, res) => {
  const { q, role } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (q && String(q).trim()) {
    const rx = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).limit(100);
  const userIds = users.map((u) => u._id);

  const [orderCounts, convCounts] = await Promise.all([
    Order.aggregate([
      { $match: { user: { $in: userIds } } },
      { $group: { _id: '$user', orderCount: { $sum: 1 }, totalSpent: { $sum: '$totalAmount' } } },
    ]),
    Conversation.aggregate([
      { $match: { customer: { $in: userIds } } },
      { $group: { _id: '$customer', convCount: { $sum: 1 } } },
    ]),
  ]);

  const orderMap = new Map(orderCounts.map((o) => [String(o._id), o]));
  const convMap = new Map(convCounts.map((c) => [String(c._id), c.convCount]));

  const enriched = users.map((u) => ({
    ...u.toJSON(),
    orderCount: orderMap.get(String(u._id))?.orderCount || 0,
    totalSpent: Math.round((orderMap.get(String(u._id))?.totalSpent || 0) * 100) / 100,
    supportConversations: convMap.get(String(u._id)) || 0,
  }));

  res.json({ success: true, data: { users: enriched } });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const { isActive, role } = req.body;
  const updates = {};
  if (typeof isActive === 'boolean') updates.isActive = isActive;
  if (role) {
    if (!['customer', 'agent', 'admin'].includes(role)) {
      throw new BadRequestError('Invalid role');
    }
    updates.role = role;
  }

  const user = await User.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
  if (!user) throw new NotFoundError('User not found');
  await logAudit({
    req,
    action: 'USER_UPDATED_BY_ADMIN',
    resourceType: 'User',
    resourceId: user._id,
    details: updates,
  });
  res.json({ success: true, data: { user: user.toJSON() } });
});

const listCoupons = asyncHandler(async (_req, res) => {
  const coupons = await Coupon.find({}).sort({ createdAt: -1 });
  res.json({ success: true, data: { coupons } });
});

const createCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.create({
    ...req.body,
    code: req.body.code.toUpperCase(),
  });
  await logAudit({ req, action: 'COUPON_CREATED', resourceType: 'Coupon', resourceId: coupon._id, details: { code: coupon.code } });
  res.status(201).json({ success: true, data: { coupon } });
});

const toggleCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) throw new NotFoundError('Coupon not found');
  coupon.isActive = !coupon.isActive;
  await coupon.save();
  res.json({ success: true, data: { coupon } });
});

const getInventoryReservations = asyncHandler(async (_req, res) => {
  const reservations = await getReservationsSummary();
  res.json({ success: true, data: { reservations } });
});

const sweepExpiredReservations = asyncHandler(async (req, res) => {
  const result = await releaseExpiredReservations();
  await logAudit({ req, action: 'RESERVATIONS_SWEPT', resourceType: 'InventoryReservation', details: result });
  res.json({ success: true, data: result });
});

const listAuditLogs = asyncHandler(async (_req, res) => {
  const logs = await AuditLog.find({}).populate('actor', 'name email role').sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, data: { logs } });
});

module.exports = {
  getDashboard,
  listCustomers,
  updateUserStatus,
  listCoupons,
  createCoupon,
  toggleCoupon,
  getInventoryReservations,
  sweepExpiredReservations,
  listAuditLogs,
};
