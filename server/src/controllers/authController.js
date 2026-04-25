const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../config/db');
const stripe = require('../services/stripe');
const { JWT_SECRET, JWT_EXPIRES_IN, CLIENT_URL } = require('../config/env');
const validate = require('../middleware/validate');

const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    email: z.string().email(),
    password: z.string().min(8),
    role: z.enum(['BUYER', 'SELLER']),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(1),
  }),
});

const generateToken = (user) =>
  jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });

const register = [
  validate(registerSchema),
  async (req, res, next) => {
    try {
      const { name, email, password, role } = req.body;

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return res.status(409).json({ message: 'Email already registered' });
      }

      const hashedPassword = await bcrypt.hash(password, 12);

      let stripeAccountId = null;
      if (role === 'SELLER') {
        const account = await stripe.accounts.create({
          type: 'express',
          email,
          capabilities: {
            transfers: { requested: true },
          },
          business_type: 'individual',
          metadata: { platform: 'antigravity' },
        });
        stripeAccountId = account.id;
      }

      const user = await prisma.user.create({
        data: {
          name,
          email,
          password: hashedPassword,
          role,
          stripeAccountId,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          stripeAccountId: true,
          stripeOnboarded: true,
          createdAt: true,
        },
      });

      const token = generateToken(user);
      res.status(201).json({ token, user });
    } catch (err) {
      next(err);
    }
  },
];

const login = [
  validate(loginSchema),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }

      if (!user.isActive) {
        return res.status(403).json({ message: 'Account suspended' });
      }

      const valid = await bcrypt.compare(password, user.password);
      if (!valid) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }

      const { password: _, ...safeUser } = user;
      const token = generateToken(safeUser);
      res.json({ token, user: safeUser });
    } catch (err) {
      next(err);
    }
  },
];

const me = async (req, res) => {
  res.json({ user: req.user });
};

module.exports = { register, login, me };
