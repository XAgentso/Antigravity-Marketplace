const prisma = require('../config/db');
const stripe = require('../services/stripe');
const { STRIPE_WEBHOOK_SECRET } = require('../config/env');
const { getIO } = require('../services/socket');
const mailer = require('../services/mailer');

const handleStripeWebhook = async (req, res, next) => {
  const sig = req.headers['stripe-signature'];

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('[Webhook] Signature verification failed:', err.message);
    return res.status(400).json({ message: `Webhook Error: ${err.message}` });
  }

  try {
    switch (event.type) {
      case 'payment_intent.succeeded': {
        await handlePaymentSucceeded(event.data.object);
        break;
      }
      case 'payment_intent.payment_failed': {
        await handlePaymentFailed(event.data.object);
        break;
      }
      default:
        console.log(`[Webhook] Unhandled event: ${event.type}`);
    }

    res.json({ received: true });
  } catch (err) {
    console.error('[Webhook] Handler error:', err);
    next(err);
  }
};

async function handlePaymentSucceeded(paymentIntent) {
  const { id: stripePaymentIntentId, metadata } = paymentIntent;

  // Idempotency check
  const existingTx = await prisma.transaction.findUnique({
    where: { stripePaymentIntentId },
  });

  if (!existingTx) {
    console.error('[Webhook] Transaction not found for PI:', stripePaymentIntentId);
    return;
  }

  if (existingTx.status === 'COMPLETED') {
    console.log('[Webhook] Already processed, skipping:', stripePaymentIntentId);
    return;
  }

  const items = JSON.parse(metadata.items);
  const buyerId = metadata.buyerId;
  const sellerId = metadata.sellerId;

  // Get the pre-created order (from create-intent step)
  const order = await prisma.order.findUnique({
    where: { id: existingTx.orderId },
    include: { buyer: true },
  });

  // Run everything in a transaction
  await prisma.$transaction(async (tx) => {
    // Create OrderItems
    await tx.orderItem.createMany({
      data: items.map((item) => ({
        orderId: order.id,
        productId: item.productId,
        sellerId: item.sellerId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal,
      })),
    });

    // Decrement stock
    for (const item of items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { decrement: item.quantity } },
      });
    }

    // Create OrderTimeline entry
    await tx.orderTimeline.create({
      data: {
        orderId: order.id,
        status: 'PLACED',
        note: 'Payment confirmed via Stripe',
      },
    });

    // Update Transaction status
    await tx.transaction.update({
      where: { stripePaymentIntentId },
      data: { status: 'COMPLETED' },
    });

    // Update order status to CONFIRMED
    await tx.order.update({
      where: { id: order.id },
      data: { status: 'PLACED' },
    });
  });

  // Fetch full order for email
  const fullOrder = await prisma.order.findUnique({
    where: { id: order.id },
    include: {
      orderItems: { include: { product: true } },
      buyer: true,
    },
  });

  // Emit Socket.io to seller
  try {
    const io = getIO();
    io.to(`user:${sellerId}`).emit('order:new', {
      orderId: order.id,
      totalAmount: order.totalAmount,
      message: 'New order received!',
    });
    io.to(`order:${order.id}`).emit('order:status_updated', {
      orderId: order.id,
      status: 'PLACED',
    });
  } catch (socketErr) {
    console.warn('[Webhook] Socket emit failed:', socketErr.message);
  }

  // Send confirmation email
  try {
    await mailer.sendOrderConfirmation({
      to: fullOrder.buyer.email,
      order: fullOrder,
      items: fullOrder.orderItems,
    });
  } catch (emailErr) {
    console.warn('[Webhook] Email failed:', emailErr.message);
  }

  console.log('[Webhook] Payment succeeded processed for order:', order.id);
}

async function handlePaymentFailed(paymentIntent) {
  const { id: stripePaymentIntentId } = paymentIntent;

  const tx = await prisma.transaction.findUnique({
    where: { stripePaymentIntentId },
    include: { order: { include: { buyer: true } } },
  });

  if (!tx) return;

  await prisma.transaction.update({
    where: { stripePaymentIntentId },
    data: { status: 'FAILED' },
  });

  // Mark order as cancelled
  await prisma.order.update({
    where: { id: tx.orderId },
    data: { status: 'CANCELLED' },
  });

  try {
    await mailer.sendPaymentFailure({
      to: tx.order.buyer.email,
      amount: tx.amount,
    });
  } catch (emailErr) {
    console.warn('[Webhook] Failure email error:', emailErr.message);
  }

  console.log('[Webhook] Payment failed handled for PI:', stripePaymentIntentId);
}

module.exports = { handleStripeWebhook };
