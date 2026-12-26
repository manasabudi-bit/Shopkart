const Order = require('../models/Order');
const Product = require('../models/Product');
const InventoryAlert = require('../models/InventoryAlert');
const { env } = require('../config/env');

async function getAdminOverviewStats() {
  const [
    totalOrders,
    revenueAgg,
    activeProducts,
    totalProducts,
    lowStockCount,
    activeAlertsCount,
    statusBreakdown,
    recentOrders,
    salesSeriesRaw,
  ] = await Promise.all([
    Order.countDocuments({}),
    Order.aggregate([
      { $match: { status: { $ne: 'Cancelled' } } },
      { $group: { _id: null, revenue: { $sum: '$total' }, count: { $sum: 1 } } },
    ]),
    Product.countDocuments({ active: true }),
    Product.countDocuments({}),
    Product.countDocuments({ active: true, stock: { $lte: env.lowStockThreshold } }),
    InventoryAlert.countDocuments({ status: 'active' }),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.find({})
      .sort({ createdAt: -1 })
      .limit(8)
      .select('orderNumber customerInfo.name total status paymentMethod items createdAt')
      .lean(),
    Order.aggregate([
      { $match: { status: { $ne: 'Cancelled' } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$total' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 14 },
    ]),
  ]);

  const revenue = revenueAgg[0]?.revenue || 0;
  const nonCancelledOrders = revenueAgg[0]?.count || 0;

  const byStatus = statusBreakdown.reduce((acc, row) => {
    acc[row._id] = row.count;
    return acc;
  }, {});

  // Format chart data nicely for Recharts
  const salesChart = salesSeriesRaw.map((row) => ({
    date: row._id.slice(5), // MM-DD
    fullDate: row._id,
    revenue: row.revenue,
    orders: row.orders,
  }));

  return {
    metrics: {
      totalOrders,
      nonCancelledOrders,
      revenue,
      activeProducts,
      totalProducts,
      lowStockCount,
      activeAlertsCount,
      lowStockThreshold: env.lowStockThreshold,
    },
    byStatus,
    recentOrders,
    salesChart,
  };
}

module.exports = { getAdminOverviewStats };
