const { z } = require('zod');
const prisma = require('../config/db');
const razorpay = require('../services/razorpay');
const validate = require('../middleware/validate');

const PLATFORM_COMMISSION_RATE = 0.10;

// GET /api/payments/onboard-status (Mocked for Razorpay MVP)
const getOnboardStatus = async (req, res, next) => {
  try {
    // For Razorpay, we'll assume sellers are onboarded for now or check a manual flag
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    res.json({ onboarded: user.onboarded || true });
  } catch (err) {
    next(err);
  }
};

const createOrderSchema = z.object({
  body: z.object({
    items: z.array(
      z.object({
        productId: z.string(),
        quantity: z.number().int().positive(),
      })
    ).min(1),
    shippingAddress: z.object({
      name: z.string(),
      line1: z.string(),
      city: z.string(),
      state: z.string(),
      postalCode: z.string(),
      country: z.string().default('IN'),
    }),
  }),
});

// POST /api/payments/create-order (Razorpay equivalent)
const createPaymentOrder = [
  validate(createOrderSchema),
  async (req, res, next) => {
    try {
      const { items, shippingAddress } = req.body;
      const buyerId = req.user.id;

      // Fetch all products
      const productIds = items.map((i) => i.productId);
      const products = await prisma.product.findMany({
        where: { id: { in: productIds }, isActive: true },
        include: { seller: true },
      });

      if (products.length !== items.length) {
        return res.status(400).json({ message: 'One or more products not found or inactive' });
      }

      // Validate stock
      for (const item of items) {
        const product = products.find((p) => p.id === item.productId);
        if (product.stock < item.quantity) {
          return res.status(400).json({
            message: `Insufficient stock for "${product.title}". Available: ${product.stock}`,
          });
        }
      }

      const seller = products[0].seller;

      // Calculate amounts
      let totalAmount = 0;
      const enrichedItems = items.map((item) => {
        const product = products.find((p) => p.id === item.productId);
        const subtotal = Number(product.price) * item.quantity;
        totalAmount += subtotal;
        return { ...item, sellerId: seller.id, unitPrice: Number(product.price), subtotal };
      });

      const commissionAmount = Number((totalAmount * PLATFORM_COMMISSION_RATE).toFixed(2));
      const sellerAmount = Number((totalAmount - commissionAmount).toFixed(2));

      // Create Razorpay Order
      const options = {
        amount: Math.round(totalAmount * 100), // in paise
        currency: 'INR',
        receipt: `receipt_${Date.now()}`,
        notes: {
          buyerId,
          sellerId: seller.id,
          shippingAddress: JSON.stringify(shippingAddress),
          items: JSON.stringify(enrichedItems),
        },
      };

      const razorpayOrder = await razorpay.orders.create(options);

      // Save pending transaction
      const transaction = await prisma.transaction.create({
        data: {
          gatewayOrderId: razorpayOrder.id,
          amount: totalAmount,
          platformCommission: commissionAmount,
          sellerAmount: sellerAmount,
          status: 'PENDING',
          order: {
            create: {
              buyerId,
              status: 'PLACED',
              totalAmount,
              shippingAddress,
            },
          },
        },
        include: { order: true },
      });

      res.json({
        gatewayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        transactionId: transaction.id,
        orderId: transaction.order.id,
        key: process.env.RAZORPAY_KEY_ID, // Frontend needs this to open the modal
      });
    } catch (err) {
      console.error('[Razorpay] Order creation failed:', err);
      next(err);
    }
  },
];

module.exports = { getOnboardStatus, createPaymentOrder };
