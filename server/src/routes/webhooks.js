const express = require('express');
const router = express.Router();
const { handleStripeWebhook } = require('../controllers/webhooksController');

/**
 * @swagger
 * /api/webhooks/stripe:
 *   post:
 *     summary: Stripe webhook endpoint (raw body required)
 *     tags: [Webhooks]
 *     description: |
 *       Handles Stripe webhook events. Must use raw body parser.
 *       Expects Stripe-Signature header.
 *
 *       Handled events:
 *       - payment_intent.succeeded → creates Order + OrderItems, updates Transaction to COMPLETED
 *       - payment_intent.payment_failed → updates Transaction to FAILED
 *     responses:
 *       200:
 *         description: Event received and processed
 *       400:
 *         description: Invalid signature
 */
router.post('/stripe', express.raw({ type: 'application/json' }), handleStripeWebhook);

module.exports = router;
