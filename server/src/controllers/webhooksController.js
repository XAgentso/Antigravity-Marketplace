const crypto = require('crypto');
const prisma = require('../config/db');
const { RAZORPAY_WEBHOOK_SECRET } = require('../config/env');
const { getIO } = require('../services/socket');
const mailer = require('../services/mailer');

const handleRazorpayWebhook = async (req, res, next) => {
  const signature = req.headers['x-razorpay-signature'];

  // Signature verification
  const body = JSON.stringify(req.body);
  const expectedSignature = crypto
    .createHmac('sha256', RAZORPAY_WEBHOOK_SECRET)
    .update(body)
    .digest('hex');

  if (signature !== expectedSignature) {
    console.error('[Webhook] Razorpay signature verification failed');
    return res.status(400).json({ message: 'Invalid signature' });
  }

  const { event, payload } = req.body;

  try {
    switch (event) {
      case 'order.paid':
      case 'payment.captured': {
        const payment = payload.payment.entity;
        const orderId = payment.order_id;
        await handlePaymentSucceeded(orderId, payment);
        break;
      }
      case 'payment.failed': {
        const payment = payload.payment.entity;
        const orderId = payment.order_id;
        await handlePaymentFailed(orderId, payment);
        break;
      }
      default:
        console.log(`[Webhook] Unhandled Razorpay event: ${event}`);
    }

    res.json({ status: 'ok' });
  } catch (err) {
    console.error('[Webhook] Handler error:', err);
    next(err);
  }
};

async function handlePaymentSucceeded(gatewayOrderId, payment) {
  // Idempotency check
  const existingTx = await prisma.transaction.findUnique({
    where: { gatewayOrderId },
    include: { order: { include: { buyer: true } } },
  });

  if (!existingTx) {
    console.error('[Webhook] Transaction not found for Gateway Order:', gatewayOrderId);
    return;
  }

  if (existingTx.status === 'COMPLETED') {
    console.log('[Webhook] Already processed, skipping:', gatewayOrderId);
    return;
  }

  // Razorpay Order notes contain our metadata
  const razorpay = require('../services/razorpay');
  const orderDetails = await razorpay.orders.fetch(gatewayOrderId);
  const items = JSON.parse(orderDetails.notes.items);
  const sellerId = orderDetails.notes.sellerId;

  // Run everything in a transaction
  await prisma.$transaction(async (tx) => {
    // Create OrderItems
    await tx.orderItem.createMany({
      data: items.map((item) => ({
        orderId: existingTx.orderId,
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
        orderId: existingTx.orderId,
        status: 'PLACED',
        note: 'Payment confirmed via Razorpay',
      },
    });

    // Update Transaction status and save Payment ID
    await tx.transaction.update({
      where: { gatewayOrderId },
      data: { 
        status: 'COMPLETED',
        gatewayPaymentId: payment.id // Razorpay Payment ID
      },
    });
  });

  // Fetch full order for notifications
  const fullOrder = await prisma.order.findUnique({
    where: { id: existingTx.orderId },
    include: {
      orderItems: { include: { product: true } },
      buyer: true,
    },
  });

  // Emit Socket.io
  try {
    const io = getIO();
    io.to(`user:${sellerId}`).emit('order:new', {
      orderId: fullOrder.id,
      totalAmount: fullOrder.totalAmount,
      message: 'New order received!',
    });
    io.to(`order:${fullOrder.id}`).emit('order:status_updated', {
      orderId: fullOrder.id,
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

  console.log('[Webhook] Razorpay payment succeeded processed for order:', fullOrder.id);
}

async function handlePaymentFailed(gatewayOrderId, payment) {
  const tx = await prisma.transaction.findUnique({
    where: { gatewayOrderId },
    include: { order: { include: { buyer: true } } },
  });

  if (!tx) return;

  await prisma.transaction.update({
    where: { gatewayOrderId },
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

  console.log('[Webhook] Razorpay payment failed handled for order:', tx.orderId);
}

module.exports = { handleRazorpayWebhook };
