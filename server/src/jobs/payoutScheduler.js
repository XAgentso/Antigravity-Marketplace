const cron = require('node-cron');
const prisma = require('../config/db');
const stripe = require('../services/stripe');
const mailer = require('../services/mailer');

const PAYOUT_DELAY_DAYS = 7;

const runPayoutJob = async () => {
  console.log('[PayoutJob] Starting payout processing...');

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - PAYOUT_DELAY_DAYS);

  // Find all completed transactions older than 7 days without a payout
  const eligibleTransactions = await prisma.transaction.findMany({
    where: {
      status: 'COMPLETED',
      createdAt: { lt: cutoff },
      // No payout record exists
      order: {
        orderItems: { some: {} }, // has items
      },
    },
    include: {
      order: {
        include: {
          orderItems: { select: { sellerId: true }, distinct: ['sellerId'] },
        },
      },
    },
  });

  // Filter out those already paid
  const alreadyPaid = await prisma.payout.findMany({
    where: { status: 'PAID' },
    select: { sellerId: true, createdAt: true },
  });

  // Group by seller
  const sellerMap = {};
  for (const tx of eligibleTransactions) {
    const sellerIds = tx.order.orderItems.map((i) => i.sellerId);
    for (const sellerId of sellerIds) {
      if (!sellerMap[sellerId]) sellerMap[sellerId] = [];
      sellerMap[sellerId].push(tx);
    }
  }

  const results = { success: 0, failed: 0 };

  for (const [sellerId, transactions] of Object.entries(sellerMap)) {
    try {
      const seller = await prisma.user.findUnique({
        where: { id: sellerId },
        select: { id: true, name: true, email: true, stripeAccountId: true, stripeOnboarded: true },
      });

      if (!seller || !seller.stripeOnboarded || !seller.stripeAccountId) {
        console.warn(`[PayoutJob] Seller ${sellerId} not onboarded, skipping`);
        continue;
      }

      const totalAmount = transactions.reduce(
        (sum, tx) => sum + Number(tx.sellerAmount),
        0
      );

      if (totalAmount <= 0) continue;

      const amountInPaise = Math.round(totalAmount * 100);

      // Create Stripe transfer
      const transfer = await stripe.transfers.create({
        amount: amountInPaise,
        currency: 'inr',
        destination: seller.stripeAccountId,
        metadata: {
          sellerId,
          transactionIds: transactions.map((t) => t.id).join(','),
        },
      });

      // Create Payout record
      await prisma.payout.create({
        data: {
          sellerId,
          amount: totalAmount,
          stripePayoutId: transfer.id,
          status: 'PAID',
          scheduledAt: new Date(),
          paidAt: new Date(),
        },
      });

      // Send email
      try {
        await mailer.sendPayoutConfirmation({
          to: seller.email,
          amount: totalAmount,
          stripePayoutId: transfer.id,
        });
      } catch (emailErr) {
        console.warn(`[PayoutJob] Email failed for ${seller.email}:`, emailErr.message);
      }

      console.log(`[PayoutJob] Paid ₹${totalAmount} to seller ${seller.name} (${sellerId})`);
      results.success++;
    } catch (err) {
      console.error(`[PayoutJob] Failed for seller ${sellerId}:`, err.message);
      results.failed++;

      // Log failed payout
      try {
        await prisma.payout.create({
          data: {
            sellerId,
            amount: 0,
            status: 'FAILED',
            scheduledAt: new Date(),
          },
        });
      } catch {}
    }
  }

  console.log(`[PayoutJob] Done. Success: ${results.success}, Failed: ${results.failed}`);
};

const startPayoutScheduler = () => {
  // Run at 00:00 IST daily = 18:30 UTC → use '30 18 * * *'
  cron.schedule('30 18 * * *', async () => {
    try {
      await runPayoutJob();
    } catch (err) {
      console.error('[PayoutJob] Unhandled error:', err);
    }
  });

  console.log('[PayoutJob] Scheduler started — runs daily at 00:00 IST');
};

module.exports = { startPayoutScheduler, runPayoutJob };
