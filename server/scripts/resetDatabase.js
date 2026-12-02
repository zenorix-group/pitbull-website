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

function describeMongoUri(uri) {
  const match = /^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?]+)(?:\/([^?]*))?/i.exec(uri || "");
  if (!match) return { hosts: [], dbName: "" };
  const hosts = match[1].split(",").map((host) => host.replace(/:\d+$/, "").replace(/^\[|\]$/g, "").toLowerCase());
  return { hosts, dbName: decodeURIComponent(match[2] || "test") };
}

const isLocalHost = (host) => ["localhost", "127.0.0.1", "::1"].includes(host);

function ask(question) {
  if (!process.stdin.isTTY) return Promise.reject(new Error("A remote reset needs an interactive terminal to confirm."));
  const readline = require("node:readline");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => { rl.close(); resolve(answer.trim()); }));
}

async function resetDatabase() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required. Add it to server/.env before resetting the database.');
  }

  if (process.env.RESET_DATABASE_CONFIRMATION !== 'RESET_PITBULL_DATABASE') {
    throw new Error(
      'Refusing to reset the database. Set RESET_DATABASE_CONFIRMATION=RESET_PITBULL_DATABASE for an intentional reset.'
    );
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to reset the database while NODE_ENV=production.");
  }

  const { hosts, dbName } = describeMongoUri(process.env.MONGO_URI);
  const local = hosts.length > 0 && hosts.every(isLocalHost);
  if (!local) {
    if (!process.argv.includes("--force-remote")) {
      throw new Error(`Refusing to reset remote database host(s) ${hosts.join(", ") || "(unknown)"}. Pass --force-remote to continue.`);
    }
    const typed = await ask(`You are about to DELETE all data in database "${dbName}" on ${hosts.join(", ")}.\nType the database name to confirm: `);
    if (!dbName || typed !== dbName) throw new Error("Confirmation did not match. Nothing was deleted.");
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
