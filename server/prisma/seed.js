const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const adminPassword = await bcrypt.hash('Admin@1234', 12);
  const sellerPassword = await bcrypt.hash('Seller@1234', 12);
  const buyerPassword = await bcrypt.hash('Buyer@1234', 12);

  // Create admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@antigravity.market' },
    update: {},
    create: {
      name: 'Admin',
      email: 'admin@antigravity.market',
      password: adminPassword,
      role: 'ADMIN',
    },
  });
  console.log('Created admin:', admin.email);

  // Create seller
  const seller = await prisma.user.upsert({
    where: { email: 'seller@antigravity.market' },
    update: {},
    create: {
      name: 'Test Seller',
      email: 'seller@antigravity.market',
      password: sellerPassword,
      role: 'SELLER',
      stripeOnboarded: false,
    },
  });
  console.log('Created seller:', seller.email);

  // Create buyer
  const buyer = await prisma.user.upsert({
    where: { email: 'buyer@antigravity.market' },
    update: {},
    create: {
      name: 'Test Buyer',
      email: 'buyer@antigravity.market',
      password: buyerPassword,
      role: 'BUYER',
    },
  });
  console.log('Created buyer:', buyer.email);

  // Create sample products
  const products = await Promise.all([
    prisma.product.upsert({
      where: { id: 'seed-product-1' },
      update: {},
      create: {
        id: 'seed-product-1',
        sellerId: seller.id,
        title: 'Premium Wireless Headphones',
        description: 'High-quality wireless headphones with 40-hour battery life, active noise cancellation, and premium sound.',
        price: 2999.00,
        stock: 50,
        images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800'],
        category: 'Electronics',
      },
    }),
    prisma.product.upsert({
      where: { id: 'seed-product-2' },
      update: {},
      create: {
        id: 'seed-product-2',
        sellerId: seller.id,
        title: 'Artisan Coffee Blend',
        description: 'Single-origin Ethiopian coffee beans, medium roast with notes of blueberry and jasmine.',
        price: 599.00,
        stock: 100,
        images: ['https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=800'],
        category: 'Food & Beverages',
      },
    }),
    prisma.product.upsert({
      where: { id: 'seed-product-3' },
      update: {},
      create: {
        id: 'seed-product-3',
        sellerId: seller.id,
        title: 'Minimalist Leather Wallet',
        description: 'Slim RFID-blocking genuine leather wallet with 6 card slots.',
        price: 1299.00,
        stock: 30,
        images: ['https://images.unsplash.com/photo-1627123424574-724758594e93?w=800'],
        category: 'Accessories',
      },
    }),
  ]);

  console.log(`Created ${products.length} products`);
  console.log('\nSeed complete!');
  console.log('\nTest credentials:');
  console.log('  Admin:  admin@antigravity.market / Admin@1234');
  console.log('  Seller: seller@antigravity.market / Seller@1234');
  console.log('  Buyer:  buyer@antigravity.market / Buyer@1234');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
