require('dotenv').config();
const mongoose = require('mongoose');

const COLLECTIONS = [
  'announcements',
  'banners',
  'carts',
  'categories',
  'counters',
  'coupons',
  'enquiries',
  'faqs',
  'managerorders',
  'orders',
  'otps',
  'payments',
  'pendingorders',
  'products',
  'reviews',
  'settings',
  'users',
  'wallets',
  'wishlists',
  'addresses',
];

async function resetDatabase() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required. Add it to server/.env before resetting the database.');
  }

  if (process.env.RESET_DATABASE_CONFIRMATION !== 'RESET_PITBULL_DATABASE') {
    throw new Error(
      'Refusing to reset the database. Set RESET_DATABASE_CONFIRMATION=RESET_PITBULL_DATABASE for an intentional reset.'
    );
  }

  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  const existing = new Set((await db.listCollections().toArray()).map(({ name }) => name));
  const targets = COLLECTIONS.filter((name) => existing.has(name));

  for (const collection of targets) {
    await db.collection(collection).deleteMany({});
  }

  console.log(`Reset ${targets.length} PITBULL application collections.`);
  if (targets.length) console.log(targets.join(', '));
}

resetDatabase()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
