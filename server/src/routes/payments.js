const express = require('express');
const router = express.Router();
const { getOnboardStatus, createPaymentOrder } = require('../controllers/paymentsController');
const { verifyToken, requireRole } = require('../middleware/auth');

/**
 * @swagger
 * /api/payments/onboard-status:
 *   get:
 *     summary: Check seller onboarding status (SELLER only)
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Returns onboarding status
 */
router.get('/onboard-status', verifyToken, requireRole('SELLER'), getOnboardStatus);

/**
 * @swagger
 * /api/payments/create-order:
 *   post:
 *     summary: Create Gateway Order for checkout (BUYER only)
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
 *         description: Returns gatewayOrderId and transactionId
 */
router.post('/create-order', verifyToken, requireRole('BUYER'), createPaymentOrder);

module.exports = router;
