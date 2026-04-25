const { z } = require('zod');
const prisma = require('../config/db');
const stripe = require('../services/stripe');
const validate = require('../middleware/validate');
const { CLIENT_URL } = require('../config/env');

const PLATFORM_COMMISSION_RATE = 0.10;

// GET /api/stripe/onboard-link
const getOnboardLink = async (req, res, next) => {
  try {
    const { stripeAccountId } = req.user;
    if (!stripeAccountId) {
      return res.status(400).json({ message: 'No Stripe account found' });
    }

    const accountLink = await stripe.accountLinks.create({
      account: stripeAccountId,
      type: 'account_onboarding',
      refresh_url: `${CLIENT_URL}/seller/dashboard?onboard=refresh`,
      return_url: `${CLIENT_URL}/seller/dashboard?onboard=complete`,
    });

    res.json({ url: accountLink.url });
  } catch (err) {
    next(err);
  }
};

// GET /api/stripe/onboard-status
const getOnboardStatus = async (req, res, next) => {
  try {
    const { stripeAccountId } = req.user;
    if (!stripeAccountId) {
      return res.json({ onboarded: false });
    }

    const account = await stripe.accounts.retrieve(stripeAccountId);
    const onboarded = account.charges_enabled && account.details_submitted;

    if (onboarded && !req.user.stripeOnboarded) {
      await prisma.user.update({
        where: { id: req.user.id },
        data: { stripeOnboarded: true },
      });
    }

    res.json({ onboarded });
  } catch (err) {
    next(err);
  }
};

const createIntentSchema = z.object({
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

// POST /api/payments/create-intent
const createPaymentIntent = [
  validate(createIntentSchema),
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

      // MVP: single seller assumption
      const seller = products[0].seller;
      if (!seller.stripeOnboarded || !seller.stripeAccountId) {
        return res.status(400).json({ message: 'Seller payment setup is incomplete' });
      }

      // Calculate amounts
      let totalAmount = 0;
      const enrichedItems = items.map((item) => {
        const product = products.find((p) => p.id === item.productId);
        const subtotal = Number(product.price) * item.quantity;
        totalAmount += subtotal;
        return { ...item, sellerId: seller.id, unitPrice: Number(product.price), subtotal };
      });

      const platformCommission = Math.round(totalAmount * PLATFORM_COMMISSION_RATE * 100);
      const sellerAmount = Math.round(totalAmount * 100) - platformCommission;

      // Create Stripe PaymentIntent
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(totalAmount * 100),
        currency: 'inr',
        application_fee_amount: platformCommission,
        transfer_data: { destination: seller.stripeAccountId },
        metadata: {
          buyerId,
          sellerId: seller.id,
          items: JSON.stringify(enrichedItems),
          shippingAddress: JSON.stringify(shippingAddress),
        },
      });

      // Save pending transaction
      const transaction = await prisma.transaction.create({
        data: {
          stripePaymentIntentId: paymentIntent.id,
          amount: totalAmount,
          platformCommission: (platformCommission / 100),
          sellerAmount: (sellerAmount / 100),
          status: 'PENDING',
          // orderId will be set after webhook fires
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
        clientSecret: paymentIntent.client_secret,
        transactionId: transaction.id,
        orderId: transaction.order.id,
      });
    } catch (err) {
      next(err);
    }
  },
];

module.exports = { getOnboardLink, getOnboardStatus, createPaymentIntent };
