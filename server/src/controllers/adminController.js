const prisma = require('../config/db');
const razorpay = require('../services/razorpay');
const mailer = require('../services/mailer');

// GET /api/admin/stats
const getStats = async (req, res, next) => {
  try {
    const [gmv, commission, totalOrders, totalUsers, totalSellers, transactionStats] =
      await Promise.all([
        prisma.transaction.aggregate({
          where: { status: 'COMPLETED' },
          _sum: { amount: true },
        }),
        prisma.transaction.aggregate({
          where: { status: 'COMPLETED' },
          _sum: { platformCommission: true },
        }),
        prisma.order.count(),
        prisma.user.count({ where: { role: { not: 'ADMIN' } } }),
        prisma.user.count({ where: { role: 'SELLER' } }),
        prisma.transaction.groupBy({
          by: ['status'],
          _count: true,
        }),
      ]);

    const completedCount = transactionStats.find((r) => r.status === 'COMPLETED')?._count || 0;
    const refundedCount = transactionStats.find((r) => r.status === 'REFUNDED')?._count || 0;
    const refundRate = completedCount > 0 ? ((refundedCount / completedCount) * 100).toFixed(2) : 0;

    // Daily GMV - last 30 days
    const since = new Date();
    since.setDate(since.getDate() - 30);
    const recentTx = await prisma.transaction.findMany({
      where: { status: 'COMPLETED', createdAt: { gte: since } },
      select: { createdAt: true, amount: true },
    });

    const daily = {};
    for (let i = 0; i < 30; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      daily[d.toISOString().split('T')[0]] = 0;
    }
    for (const tx of recentTx) {
      const key = tx.createdAt.toISOString().split('T')[0];
      if (daily[key] !== undefined) daily[key] += Number(tx.amount);
    }
    const dailyGmv = Object.entries(daily)
      .map(([date, amount]) => ({ date, amount }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Top 5 sellers
    const topSellers = await prisma.orderItem.groupBy({
      by: ['sellerId'],
      _sum: { subtotal: true },
      _count: { orderId: true },
      orderBy: { _sum: { subtotal: 'desc' } },
      take: 5,
    });

    const sellerIds = topSellers.map((s) => s.sellerId);
    const sellerUsers = await prisma.user.findMany({
      where: { id: { in: sellerIds } },
      select: { id: true, name: true, email: true },
    });

    const topSellersEnriched = topSellers.map((s) => ({
      ...s,
      seller: sellerUsers.find((u) => u.id === s.sellerId),
    }));

    res.json({
      gmv: Number(gmv._sum.amount) || 0,
      commission: Number(commission._sum.platformCommission) || 0,
      totalOrders,
      totalUsers,
      totalSellers,
      refundRate: Number(refundRate),
      dailyGmv,
      topSellers: topSellersEnriched,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/vendors
const getVendors = async (req, res, next) => {
  try {
    const { search, onboarded } = req.query;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;

    const where = {
      role: 'SELLER',
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      }),
      ...(onboarded !== undefined && { onboarded: onboarded === 'true' }),
    };

    const [sellers, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, name: true, email: true, onboarded: true,
          isActive: true, createdAt: true,
          _count: { select: { products: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    // Enrich with revenue
    const sellerRevenues = await prisma.orderItem.groupBy({
      by: ['sellerId'],
      where: { sellerId: { in: sellers.map((s) => s.id) } },
      _sum: { subtotal: true },
    });

    const enriched = sellers.map((s) => ({
      ...s,
      revenue: Number(sellerRevenues.find((r) => r.sellerId === s.id)?._sum.subtotal) || 0,
    }));

    res.json({ sellers: enriched, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/vendors/:id/suspend
const suspendVendor = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await prisma.user.findFirst({ where: { id, role: 'SELLER' } });
    if (!user) return res.status(404).json({ message: 'Seller not found' });

    await prisma.$transaction([
      prisma.user.update({ where: { id }, data: { isActive: false } }),
      prisma.product.updateMany({ where: { sellerId: id }, data: { isActive: false } }),
    ]);

    res.json({ message: 'Seller suspended' });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/transactions
const getTransactions = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;
    const { status, startDate, endDate } = req.query;

    const where = {
      ...(status && { status }),
      ...(startDate || endDate
        ? {
            createdAt: {
              ...(startDate && { gte: new Date(startDate) }),
              ...(endDate && { lte: new Date(endDate) }),
            },
          }
        : {}),
    };

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          order: {
            select: {
              id: true,
              buyer: { select: { name: true } },
              orderItems: { select: { seller: { select: { name: true } } }, take: 1 },
            },
          },
        },
      }),
      prisma.transaction.count({ where }),
    ]);

    res.json({ transactions, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/refunds
const getRefunds = async (req, res, next) => {
  try {
    const refunds = await prisma.refund.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        transaction: true,
        order: {
          include: { buyer: { select: { name: true, email: true } } },
        },
      },
    });
    res.json(refunds);
  } catch (err) {
    next(err);
  }
};

// POST /api/admin/refunds/:id/approve
const approveRefund = async (req, res, next) => {
  try {
    const refund = await prisma.refund.findUnique({
      where: { id: req.params.id, status: 'PENDING' },
      include: {
        transaction: true,
        order: { include: { buyer: { select: { email: true } } } },
      },
    });

    if (!refund) return res.status(404).json({ message: 'Pending refund not found' });

    if (!refund.transaction.gatewayPaymentId) {
      return res.status(400).json({ message: 'No gateway payment ID found to refund' });
    }

    // Razorpay Refund
    const razorpayRefund = await razorpay.payments.refund(refund.transaction.gatewayPaymentId, {
      amount: Math.round(Number(refund.amount) * 100),
      notes: { refundId: refund.id }
    });

    await prisma.$transaction([
      prisma.refund.update({
        where: { id: refund.id },
        data: { status: 'COMPLETED', gatewayRefundId: razorpayRefund.id },
      }),
      prisma.transaction.update({
        where: { id: refund.transactionId },
        data: { status: 'REFUNDED' },
      }),
    ]);

    try {
      await mailer.sendRefundNotification({
        to: refund.order.buyer.email,
        amount: refund.amount,
        approved: true,
      });
    } catch {}

    res.json({ message: 'Refund approved and processed via Razorpay' });
  } catch (err) {
    console.error('[Admin] Refund failed:', err);
    next(err);
  }
};

// POST /api/admin/refunds/:id/reject
const rejectRefund = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const refund = await prisma.refund.findUnique({
      where: { id: req.params.id, status: 'PENDING' },
      include: { order: { include: { buyer: { select: { email: true } } } } },
    });

    if (!refund) return res.status(404).json({ message: 'Pending refund not found' });

    await prisma.refund.update({
      where: { id: refund.id },
      data: { status: 'REJECTED' },
    });

    try {
      await mailer.sendRefundNotification({
        to: refund.order.buyer.email,
        amount: refund.amount,
        approved: false,
        reason,
      });
    } catch {}

    res.json({ message: 'Refund rejected' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getStats, getVendors, suspendVendor, getTransactions, getRefunds, approveRefund, rejectRefund };
