# Antigravity — Multi-Vendor Marketplace

A production-ready multi-vendor marketplace MVP built with React + Node.js + PostgreSQL + Prisma + Stripe Connect.

## MVP Core Loop
**buyer pays → webhook fires → order created → seller balance updated ✅**

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18, Vite, Tailwind CSS, Redux Toolkit, React Query v5, Stripe Elements |
| Backend | Node.js, Express, Prisma ORM |
| Database | PostgreSQL 15 |
| Payments | Stripe Connect (Express accounts) |
| Real-time | Socket.io |
| Email | Resend |
| Storage | Cloudinary |
| Infra | Docker, nginx, GitHub Actions |

## Quick Start

### Prerequisites
- Node.js 20+
- PostgreSQL 15
- Stripe account (with Connect enabled)

### 1. Clone and install
```bash
npm run install:all
```

### 2. Configure environment
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
# Edit both .env files with your actual values
```

### 3. Set up database
```bash
npm run db:migrate     # Run migrations
npm run db:seed        # Seed test data
```

### 4. Start development servers
```bash
npm run dev:server     # API on http://localhost:5000
npm run dev:client     # UI on http://localhost:3000
```

### 5. Stripe webhook (local testing)
```bash
stripe listen --forward-to localhost:5000/api/webhooks/stripe
```

## Test Credentials (after seed)
| Role | Email | Password |
|------|-------|----------|
| Admin | admin@antigravity.market | Admin@1234 |
| Seller | seller@antigravity.market | Seller@1234 |
| Buyer | buyer@antigravity.market | Buyer@1234 |

## API Documentation
Swagger UI available at: `http://localhost:5000/api/docs`

## Docker Deployment
```bash
docker compose up -d
```

## Project Structure
```
antigravity/
  server/
    src/
      config/       → db.js, env.js
      middleware/   → auth.js, errorHandler.js, validate.js
      routes/       → auth, products, orders, payments, webhooks, admin
      controllers/  → one file per route
      services/     → stripe.js, mailer.js, socket.js
      jobs/         → payoutScheduler.js
    prisma/         → schema.prisma, seed.js
    index.js
  client/
    src/
      pages/auth, buyer, seller, admin
      components/payment, tracking, ui
      store/        → Redux Toolkit slices
      hooks/        → useSocket, useAuth
      lib/          → axios.js
```

## GitHub Actions CI/CD
Add these secrets to your GitHub repository:
- `DEPLOY_HOST` — your server IP
- `DEPLOY_USER` — SSH username  
- `DEPLOY_KEY` — SSH private key
