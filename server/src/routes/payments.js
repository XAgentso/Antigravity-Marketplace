const express = require('express');
const router = express.Router();
const { getOnboardLink, getOnboardStatus, createPaymentIntent } = require('../controllers/paymentsController');
const { verifyToken, requireRole } = require('../middleware/auth');

/**
 * @swagger
 * /api/stripe/onboard-link:
 *   get:
 *     summary: Get Stripe Connect onboarding link (SELLER only)
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Returns Stripe onboarding URL
 */
router.get('/stripe/onboard-link', verifyToken, requireRole('SELLER'), getOnboardLink);

/**
 * @swagger
 * /api/stripe/onboard-status:
 *   get:
 *     summary: Check Stripe Connect onboarding status (SELLER only)
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Returns onboarding status { onboarded:boolean }
 */
router.get('/stripe/onboard-status', verifyToken, requireRole('SELLER'), getOnboardStatus);

/**
 * @swagger
 * /api/payments/create-intent:
 *   post:
 *     summary: Create Stripe PaymentIntent for checkout (BUYER only)
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items, shippingAddress]
 *             properties:
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     productId: { type: string }
 *                     quantity: { type: integer }
 *               shippingAddress:
 *                 type: object
 *                 properties:
 *                   name: { type: string }
 *                   line1: { type: string }
 *                   city: { type: string }
 *                   state: { type: string }
 *                   postalCode: { type: string }
 *     responses:
 *       200:
 *         description: Returns clientSecret and transactionId
 */
router.post('/payments/create-intent', verifyToken, requireRole('BUYER'), createPaymentIntent);

module.exports = router;
