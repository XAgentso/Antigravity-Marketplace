const { z } = require('zod');
const prisma = require('../config/db');
const validate = require('../middleware/validate');
const { getIO } = require('../services/socket');
const mailer = require('../services/mailer');

// Status transition rules
const SELLER_TRANSITIONS = {
  PLACED: 'CONFIRMED',
  CONFIRMED: 'PACKED',
  PACKED: 'SHIPPED',
};

const BUYER_TRANSITIONS = {
  SHIPPED: 'DELIVERED',
};

const CANCELLABLE = ['PLACED', 'CONFIRMED', 'PACKED'];

// GET /api/orders/buyer
const getBuyerOrders = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where: { buyerId: req.user.id },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          orderItems: {
            include: { product: { select: { title: true, images: true } } },
          },
          transaction: { select: { status: true } },
        },
      }),
      prisma.order.count({ where: { buyerId: req.user.id } }),
    ]);

    res.json({ orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
};

// GET /api/orders/seller
const getSellerOrders = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const skip = (page - 1) * limit;

    const orderIds = await prisma.orderItem.findMany({
      where: { sellerId: req.user.id },
      select: { orderId: true },
      distinct: ['orderId'],
    });
    const ids = orderIds.map((o) => o.orderId);

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where: { id: { in: ids } },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          buyer: { select: { name: true, email: true } },
          orderItems: {
            where: { sellerId: req.user.id },
            include: { product: { select: { title: true, images: true } } },
          },
        },
      }),
      prisma.order.count({ where: { id: { in: ids } } }),
    ]);

    res.json({ orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
};

// GET /api/orders/:id
const getOrderById = async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        buyer: { select: { id: true, name: true, email: true } },
        orderItems: {
          include: {
            product: { select: { id: true, title: true, images: true, price: true } },
            seller: { select: { id: true, name: true } },
          },
        },
        timeline: { orderBy: { createdAt: 'desc' } },
        transaction: true,
        refunds: true,
      },
    });

    if (!order) return res.status(404).json({ message: 'Order not found' });

    // Authorization: buyer or seller of this order
    const isBuyer = order.buyerId === req.user.id;
    const isSeller = order.orderItems.some((i) => i.sellerId === req.user.id);
    const isAdmin = req.user.role === 'ADMIN';

    if (!isBuyer && !isSeller && !isAdmin) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(order);
  } catch (err) {
    next(err);
  }
};

const updateStatusSchema = z.object({
  body: z.object({
    status: z.enum(['CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
    note: z.string().optional(),
  }),
});

// PATCH /api/orders/:id/status
const updateOrderStatus = [
  validate(updateStatusSchema),
  async (req, res, next) => {
    try {
      const { status: newStatus, note } = req.body;

      const order = await prisma.order.findUnique({
        where: { id: req.params.id },
        include: {
          buyer: { select: { email: true } },
          orderItems: { select: { sellerId: true } },
        },
      });

      if (!order) return res.status(404).json({ message: 'Order not found' });

      const isBuyer = order.buyerId === req.user.id;
      const isSeller = order.orderItems.some((i) => i.sellerId === req.user.id);

      if (!isBuyer && !isSeller) {
        return res.status(403).json({ message: 'Access denied' });
      }

      // Validate transition
      if (newStatus === 'CANCELLED') {
        if (!CANCELLABLE.includes(order.status)) {
          return res.status(400).json({ message: `Cannot cancel order in ${order.status} status` });
        }
      } else if (isSeller) {
        if (SELLER_TRANSITIONS[order.status] !== newStatus) {
          return res.status(400).json({
            message: `Invalid transition: ${order.status} → ${newStatus}`,
          });
        }
      } else if (isBuyer) {
        if (BUYER_TRANSITIONS[order.status] !== newStatus) {
          return res.status(400).json({
            message: `Invalid transition: ${order.status} → ${newStatus}`,
          });
        }
      }

      const [updatedOrder] = await prisma.$transaction([
        prisma.order.update({
          where: { id: order.id },
          data: { status: newStatus },
        }),
        prisma.orderTimeline.create({
          data: {
            orderId: order.id,
            status: newStatus,
            note: note || `Status updated to ${newStatus}`,
            changedById: req.user.id,
          },
        }),
      ]);

      // Socket emit
      try {
        const io = getIO();
        io.to(`order:${order.id}`).emit('order:status_updated', {
          orderId: order.id,
          status: newStatus,
        });
      } catch (socketErr) {
        console.warn('[Orders] Socket emit failed:', socketErr.message);
      }

      // Email buyer
      try {
        await mailer.sendStatusUpdate({
          to: order.buyer.email,
          order: updatedOrder,
          newStatus,
        });
      } catch (emailErr) {
        console.warn('[Orders] Status email failed:', emailErr.message);
      }

      res.json(updatedOrder);
    } catch (err) {
      next(err);
    }
  },
];

// POST /api/orders/:id/refund-request
const requestRefund = [
  validate(
    z.object({
      body: z.object({
        reason: z.string().min(20),
        amount: z.number().positive().optional(),
      }),
    })
  ),
  async (req, res, next) => {
    try {
      const { reason, amount } = req.body;

      const order = await prisma.order.findFirst({
        where: { id: req.params.id, buyerId: req.user.id, status: 'DELIVERED' },
        include: { transaction: true, refunds: true },
      });

      if (!order) {
        return res.status(404).json({ message: 'Order not found or not eligible for refund' });
      }

      if (order.refunds.length > 0) {
        return res.status(400).json({ message: 'Refund already requested' });
      }

      const refundAmount = amount || Number(order.totalAmount);

      const refund = await prisma.refund.create({
        data: {
          transactionId: order.transaction.id,
          orderId: order.id,
          amount: refundAmount,
          reason,
          status: 'PENDING',
        },
      });

      res.status(201).json(refund);
    } catch (err) {
      next(err);
    }
  },
];

// GET /api/seller/analytics
const getSellerAnalytics = async (req, res, next) => {
  try {
    const { sellerId } = req.user;
    const sellerId2 = req.user.id;

    // Last 14 days
    const since = new Date();
    since.setDate(since.getDate() - 14);

    const transactions = await prisma.transaction.findMany({
      where: {
        status: 'COMPLETED',
        createdAt: { gte: since },
        order: {
          orderItems: { some: { sellerId: sellerId2 } },
        },
      },
      select: { createdAt: true, sellerAmount: true },
    });

    // Group by day
    const daily = {};
    for (let i = 0; i < 14; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      daily[key] = 0;
    }

    for (const tx of transactions) {
      const key = tx.createdAt.toISOString().split('T')[0];
      if (daily[key] !== undefined) {
        daily[key] += Number(tx.sellerAmount);
      }
    }

    const chart = Object.entries(daily)
      .map(([date, revenue]) => ({ date, revenue }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Summary stats
    const [totalRevenue, pendingPayout, activeListings, totalOrders] = await Promise.all([
      prisma.transaction.aggregate({
        where: { status: 'COMPLETED', order: { orderItems: { some: { sellerId: sellerId2 } } } },
        _sum: { sellerAmount: true },
      }),
      prisma.transaction.aggregate({
        where: {
          status: 'COMPLETED',
          order: { orderItems: { some: { sellerId: sellerId2 } } },
          payout: null,
        },
        _sum: { sellerAmount: true },
      }).catch(() => ({ _sum: { sellerAmount: 0 } })),
      prisma.product.count({ where: { sellerId: sellerId2, isActive: true } }),
      prisma.orderItem.findMany({
        where: { sellerId: sellerId2 },
        distinct: ['orderId'],
        select: { orderId: true },
      }),
    ]);

    res.json({
      chart,
      totalRevenue: Number(totalRevenue._sum.sellerAmount) || 0,
      pendingPayout: Number(pendingPayout._sum?.sellerAmount) || 0,
      activeListings,
      totalOrders: totalOrders.length,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getBuyerOrders,
  getSellerOrders,
  getOrderById,
  updateOrderStatus,
  requestRefund,
  getSellerAnalytics,
};
