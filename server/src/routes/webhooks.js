const express = require('express');
const router = express.Router();
const { handleRazorpayWebhook } = require('../controllers/webhooksController');

/**
 * @swagger
 * /api/webhooks/razorpay:
 *   post:
 *     summary: Razorpay webhook endpoint
 *     tags: [Webhooks]
 *     description: |
 *       Handles Razorpay webhook events. 
 *       Expects X-Razorpay-Signature header.
 *
 *       Handled events:
 *       - order.paid → creates Order + OrderItems, updates Transaction to COMPLETED
 *       - payment.failed → updates Transaction to FAILED
 *     responses:
 *       200:
 *         description: Event received and processed
 *       400:
 *         description: Invalid signature
 */
router.post('/razorpay', express.json(), handleRazorpayWebhook);

module.exports = router;
