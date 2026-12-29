const { Order, Product, User, Conversation, SupportTicket } = require('../models');

async function getAdminDashboardAnalytics(days = 30) {
  const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const validRevenueStatuses = ['confirmed', 'processing', 'shipped', 'delivered', 'refund_requested'];

  const [
    orderAgg,
    totalCustomers,
    totalProducts,
    activeSupportCount,
    openTicketsCount,
    recentOrders,
    bestSellingProducts,
    lowStockProducts,
    salesTrendRaw,
    statusBreakdownRaw,
  ] = await Promise.all([
    Order.aggregate([
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalRevenue: {
            $sum: {
              $cond: [{ $in: ['$status', validRevenueStatuses] }, '$totalAmount', 0],
            },
          },
          validOrderCount: {
            $sum: {
              $cond: [{ $in: ['$status', validRevenueStatuses] }, 1, 0],
            },
          },
        },
      },
    ]),
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments({ isActive: true }),
    Conversation.countDocuments({ status: { $in: ['waiting_for_agent', 'assigned'] } }),
    SupportTicket.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
    Order.find({})
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(8),
    Product.find({ isActive: true })
      .populate('category', 'name')
      .sort({ soldCount: -1 })
      .limit(6),
    Product.find({
      isActive: true,
      $expr: { $lte: [{ $subtract: ['$stock', '$reservedStock'] }, '$lowStockThreshold'] },
    })
      .populate('category', 'name')
      .sort({ stock: 1 })
      .limit(12),
    Order.aggregate([
      { $match: { createdAt: { $gte: sinceDate }, status: { $in: validRevenueStatuses } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$totalAmount' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  const stats = orderAgg[0] || { totalOrders: 0, totalRevenue: 0, validOrderCount: 0 };
  const averageOrderValue = stats.validOrderCount > 0 ? Math.round((stats.totalRevenue / stats.validOrderCount) * 100) / 100 : 0;

  return {
    kpis: {
      totalRevenue: Math.round(stats.totalRevenue * 100) / 100,
      totalOrders: stats.totalOrders,
      totalCustomers,
      totalProducts,
      averageOrderValue,
      lowStockCount: lowStockProducts.length,
      activeSupportCount,
      openTicketsCount,
    },
    salesTrend: salesTrendRaw.map((row) => ({
      date: row._id,
      revenue: Math.round(row.revenue),
      orders: row.orders,
    })),
    statusBreakdown: statusBreakdownRaw.map((s) => ({
      status: s._id,
      count: s.count,
    })),
    recentOrders,
    bestSellingProducts: bestSellingProducts.map((p) => p.toJSON()),
    lowStockProducts: lowStockProducts.map((p) => ({
      _id: p._id,
      title: p.title,
      sku: p.sku,
      category: p.category?.name || 'Uncategorized',
      stock: p.stock,
      reservedStock: p.reservedStock,
      availableStock: Math.max(0, p.stock - p.reservedStock),
      lowStockThreshold: p.lowStockThreshold,
      price: p.price,
    })),
  };
}

module.exports = { getAdminDashboardAnalytics };
