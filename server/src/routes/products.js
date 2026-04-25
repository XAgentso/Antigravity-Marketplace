const express = require('express');
const router = express.Router();
const {
  listProducts, getProduct, createProduct, updateProduct,
  deleteProduct, sellerProducts,
} = require('../controllers/productsController');
const { verifyToken, requireRole } = require('../middleware/auth');

/**
 * @swagger
 * /api/products:
 *   get:
 *     summary: List all active products (paginated)
 *     tags: [Products]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 12 }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Paginated product list
 */
router.get('/', listProducts);

/**
 * @swagger
 * /api/products/{id}:
 *   get:
 *     summary: Get single product by ID
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Product object
 *       404:
 *         description: Product not found
 */
router.get('/:id', getProduct);

/**
 * @swagger
 * /api/products:
 *   post:
 *     summary: Create a product (SELLER only)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [title, description, price, stock, category]
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *               price: { type: number }
 *               stock: { type: integer }
 *               category: { type: string }
 *               images: { type: array, items: { type: string, format: binary } }
 *     responses:
 *       201:
 *         description: Product created
 */
router.post('/', verifyToken, requireRole('SELLER'), createProduct);

router.put('/:id', verifyToken, requireRole('SELLER'), updateProduct);
router.delete('/:id', verifyToken, requireRole('SELLER'), deleteProduct);

// Seller's own products
router.get('/seller/list', verifyToken, requireRole('SELLER'), sellerProducts);

module.exports = router;
