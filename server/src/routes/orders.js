const express = require('express');
const router = express.Router();
const {
  getBuyerOrders, getSellerOrders, getOrderById,
  updateOrderStatus, requestRefund, getSellerAnalytics,
} = require('../controllers/ordersController');
const { verifyToken, requireRole } = require('../middleware/auth');

/**
 * @swagger
 * /api/orders/buyer:
 *   get:
 *     summary: Get buyer's own orders (paginated)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of buyer orders
 */
router.get('/buyer', verifyToken, requireRole('BUYER'), getBuyerOrders);

/**
 * @swagger
 * /api/orders/seller:
 *   get:
 *     summary: Get seller's incoming orders
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of seller orders
 */
router.get('/seller', verifyToken, requireRole('SELLER'), getSellerOrders);

router.get('/seller/analytics', verifyToken, requireRole('SELLER'), getSellerAnalytics);

/**
 * @swagger
 * /api/orders/{id}:
 *   get:
 *     summary: Get full order detail (buyer or seller)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Full order with timeline
 *       403:
 *         description: Access denied
 */
router.get('/:id', verifyToken, getOrderById);

/**
 * @swagger
 * /api/orders/{id}/status:
 *   patch:
 *     summary: Update order status (seller advances, buyer confirms delivery)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [CONFIRMED, PACKED, SHIPPED, DELIVERED, CANCELLED]
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Updated order
 */
router.patch('/:id/status', verifyToken, updateOrderStatus);

router.post('/:id/refund-request', verifyToken, requireRole('BUYER'), requestRefund);

module.exports = router;
