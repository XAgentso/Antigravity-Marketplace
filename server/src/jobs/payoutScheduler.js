const cron = require('node-cron');
const prisma = require('../config/db');
const mailer = require('../services/mailer');

const PAYOUT_DELAY_DAYS = 7;

/**
 * Payout Scheduler
 * In this version, we identify eligible transactions and mark them for payout.
 * For Razorpay India, actual payouts are often handled via RazorpayX or manual dashboard transfers.
 */
const runPayoutJob = async () => {
  console.log('[PayoutJob] Starting payout processing...');

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - PAYOUT_DELAY_DAYS);

  // Find all completed transactions older than 7 days without a payout
  const eligibleTransactions = await prisma.transaction.findMany({
    where: {
      status: 'COMPLETED',
      createdAt: { lt: cutoff },
      payoutId: null, // Only those not yet in a payout
    },
    include: {
      order: {
        include: {
          orderItems: { select: { sellerId: true }, distinct: ['sellerId'] },
        },
      },
    },
  });

  if (eligibleTransactions.length === 0) {
    console.log('[PayoutJob] No eligible transactions found.');
    return;
  }

  // Group by seller
  const sellerMap = {};
  for (const tx of eligibleTransactions) {
    // Assumption: One seller per transaction/order for MVP
    const sellerId = tx.order.orderItems[0]?.sellerId;
    if (sellerId) {
      if (!sellerMap[sellerId]) sellerMap[sellerId] = [];
      sellerMap[sellerId].push(tx);
    }
  }

  const results = { success: 0, failed: 0 };

  for (const [sellerId, transactions] of Object.entries(sellerMap)) {
    try {
      const seller = await prisma.user.findUnique({
        where: { id: sellerId },
        select: { id: true, name: true, email: true, onboarded: true },
      });

      if (!seller || !seller.onboarded) {
        console.warn(`[PayoutJob] Seller ${sellerId} not fully onboarded, skipping`);
        continue;
      }

      const totalAmount = transactions.reduce(
        (sum, tx) => sum + Number(tx.sellerAmount),
        0
      );

      if (totalAmount <= 0) continue;

      // Note: For automated payouts via RazorpayX, you would use the Razorpay SDK here.
      // For now, we create a Payout record as 'PENDING' or 'PAID' (manual record)
      
      await prisma.$transaction(async (tx) => {
        const payout = await tx.payout.create({
          data: {
            sellerId,
            amount: totalAmount,
            status: 'PAID', // Marked as paid (assuming manual/batch dashboard process)
            scheduledAt: new Date(),
            paidAt: new Date(),
          },
        });

        // Link transactions to this payout
        await tx.transaction.updateMany({
          where: { id: { in: transactions.map(t => t.id) } },
          data: { payoutId: payout.id },
        });

        // Send email
        try {
          await mailer.sendPayoutConfirmation({
            to: seller.email,
            amount: totalAmount,
            gatewayPayoutId: 'MANUAL_BATCH_' + payout.id,
          });
        } catch (emailErr) {
          console.warn(`[PayoutJob] Email failed for ${seller.email}:`, emailErr.message);
        }
      });

      console.log(`[PayoutJob] Processed ₹${totalAmount} payout for seller ${seller.name}`);
      results.success++;
    } catch (err) {
      console.error(`[PayoutJob] Failed for seller ${sellerId}:`, err.message);
      results.failed++;
    }
  }

  console.log(`[PayoutJob] Done. Success: ${results.success}, Failed: ${results.failed}`);
};

const startPayoutScheduler = () => {
  // Run at 00:00 IST daily = 18:30 UTC
  cron.schedule('30 18 * * *', async () => {
    try {
      await runPayoutJob();
    } catch (err) {
      console.error('[PayoutJob] Unhandled error:', err);
    }
  });

  console.log('[PayoutJob] Payout Scheduler initialized.');
};

module.exports = { startPayoutScheduler, runPayoutJob };
