const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const { z } = require('zod');
const prisma = require('../config/db');
const validate = require('../middleware/validate');
const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = require('../config/env');

cloudinary.config({
  cloud_name: CLOUDINARY_CLOUD_NAME,
  api_key: CLOUDINARY_API_KEY,
  api_secret: CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'antigravity/products',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 800, height: 800, crop: 'limit', quality: 'auto' }],
  },
});

const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

const productSchema = z.object({
  body: z.object({
    title: z.string().min(3).max(200),
    description: z.string().min(10),
    price: z.coerce.number().positive(),
    stock: z.coerce.number().int().nonnegative(),
    category: z.string().min(2),
  }),
});

const updateSchema = z.object({
  body: z.object({
    title: z.string().min(3).max(200).optional(),
    description: z.string().min(10).optional(),
    price: z.coerce.number().positive().optional(),
    stock: z.coerce.number().int().nonnegative().optional(),
    category: z.string().min(2).optional(),
    isActive: z.boolean().optional(),
  }),
});

// GET /api/products - paginated public list
const listProducts = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 12);
    const skip = (page - 1) * limit;
    const { search, category } = req.query;

    const where = {
      isActive: true,
      ...(search && {
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      }),
      ...(category && { category }),
    };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { seller: { select: { id: true, name: true } } },
      }),
      prisma.product.count({ where }),
    ]);

    res.json({
      products,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/products/:id
const getProduct = async (req, res, next) => {
  try {
    const product = await prisma.product.findFirst({
      where: { id: req.params.id, isActive: true },
      include: { seller: { select: { id: true, name: true } } },
    });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (err) {
    next(err);
  }
};

// POST /api/products - SELLER only
const createProduct = [
  upload.array('images', 5),
  validate(productSchema),
  async (req, res, next) => {
    try {
      const images = req.files?.map((f) => f.path) || [];
      const { title, description, price, stock, category } = req.body;

      const product = await prisma.product.create({
        data: {
          sellerId: req.user.id,
          title,
          description,
          price,
          stock: parseInt(stock),
          images,
          category,
        },
      });
      res.status(201).json(product);
    } catch (err) {
      next(err);
    }
  },
];

// PUT /api/products/:id - SELLER only (own products)
const updateProduct = [
  upload.array('images', 5),
  validate(updateSchema),
  async (req, res, next) => {
    try {
      const product = await prisma.product.findFirst({
        where: { id: req.params.id, sellerId: req.user.id },
      });
      if (!product) return res.status(404).json({ message: 'Product not found' });

      const newImages = req.files?.map((f) => f.path);
      const data = {
        ...req.body,
        ...(newImages?.length && { images: newImages }),
      };

      const updated = await prisma.product.update({
        where: { id: req.params.id },
        data,
      });
      res.json(updated);
    } catch (err) {
      next(err);
    }
  },
];

// DELETE /api/products/:id - SELLER only (soft delete)
const deleteProduct = async (req, res, next) => {
  try {
    const product = await prisma.product.findFirst({
      where: { id: req.params.id, sellerId: req.user.id },
    });
    if (!product) return res.status(404).json({ message: 'Product not found' });

    await prisma.product.update({
      where: { id: req.params.id },
      data: { isActive: false },
    });
    res.json({ message: 'Product deleted' });
  } catch (err) {
    next(err);
  }
};

// GET /api/seller/products - SELLER own products
const sellerProducts = async (req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      where: { sellerId: req.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { orderItems: true } },
      },
    });
    res.json(products);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  sellerProducts,
};
