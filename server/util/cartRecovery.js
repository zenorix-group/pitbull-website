const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Setting = require("../model/settingModel");
const User = require("../model/userModel");
const Cart = require("../model/cartModel");
const Order = require("../model/orderModel");
const Product = require("../model/productModel");
const PendingOrder = require("../model/pendingOrderModel");
const { Recovery, ReminderClaim } = require("../model/cartRecoveryModel");
const { CheckoutError } = require("./storeMarkets");
const { catalogLines, checkoutCartVersion } = require("./checkoutQuote");
const mailSender = require("./mailSender");

const RECOVERY_SETTING = "cart_recovery";
const hour = 3600000;
const retention = 14 * 24 * hour;
const digest = value => crypto.createHash("sha256").update(value).digest("hex");
const normalizeEmail = value => typeof value === "string" ? value.trim().toLowerCase() : "";
const owner = user => ({ user: user?._id || null });
const validKey = (value, length) => typeof value === "string" && value.length === length && /^[a-f0-9]+$/.test(value);

function storefrontOrigin() {
  try {
    const url = new URL(process.env.FRONTEND_URL || process.env.CLIENT_URL);
    if (url.protocol === "https:" || (url.protocol === "http:" && process.env.NODE_ENV !== "production")) return url.origin;
  } catch {
    // No storefront URL has been configured.
  }
  return null;
}

async function recoverySettings() {
  const record = await Setting.findOne({ key: RECOVERY_SETTING }).lean();
  return { enabled: false, delayHours: null, ...(record?.value || {}) };
}

function readyToSend() {
  return Boolean(storefrontOrigin() && process.env.MAIL_HOST && process.env.MAIL_FROM);
}

async function saveRecoverySettings(input) {
  if (typeof input.enabled !== "boolean" ||
    (input.delayHours !== null && (!Number.isInteger(input.delayHours) || input.delayHours < 1 || input.delayHours > 168)) ||
    (input.enabled && !input.delayHours)) {
    throw new CheckoutError("Set a reminder delay from 1 to 168 hours.");
  }
  if (input.enabled && !readyToSend()) throw new CheckoutError("Configure the storefront URL, MAIL_HOST and MAIL_FROM first.");
  const value = { enabled: input.enabled, delayHours: input.delayHours };
  await Setting.updateOne({ key: RECOVERY_SETTING }, { $set: { value } }, { upsert: true });
  return value;
}

async function captureRecovery(input, user) {
  if (!validKey(input.key, 32) || !Number.isSafeInteger(input.revision) || input.revision < 1 || input.consent !== true) {
    throw new CheckoutError("Cart reminder consent is required.");
  }
  if (input.mode === "buy-now") throw new CheckoutError("Save products to your cart to use a reminder.");
  const settings = await recoverySettings();
  if (!settings.enabled || !readyToSend()) throw new CheckoutError("Cart reminders are currently unavailable.", 409);
  if (user && (user.role !== "user" || !user.isActive)) throw new CheckoutError("Cart reminders are for customers.", 403);
  const email = normalizeEmail(user ? user.email : input.email);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new CheckoutError("Enter a valid email address.");
  const cart = user && await Cart.findOne({ user: user._id }).lean();
  const lines = await catalogLines(user ? cart?.items : input.items, 1);
  const checkoutKey = digest(input.key);
  const now = new Date();
  try {
    await Recovery.updateOne({ checkoutKey, ...owner(user), revision: { $lte: input.revision }, status: { $in: ["pending", "opted-out"] } }, {
      $set: {
        email, cartId: cart?._id || null, cartVersion: cart ? checkoutCartVersion(cart) : null, status: "pending", revision: input.revision,
        items: lines.map(({ productId, quantity, attributes }) => ({ productId, quantity, attributes })),
        lastActivity: now, expiresAt: new Date(now.getTime() + retention),
      },
    }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
    throw new CheckoutError("A reminder has already been processed for this checkout.", 409);
  }
}

async function cancelRecovery(key, revision, user) {
  if (!validKey(key, 32) || !Number.isSafeInteger(revision) || revision < 1) return;
  const now = new Date();
  try {
    await Recovery.updateOne({
      checkoutKey: digest(key), ...owner(user), revision: { $lte: revision }, status: { $in: ["pending", "sending", "sent", "opted-out"] },
    }, {
      $set: { status: "opted-out", revision, lastActivity: now, expiresAt: new Date(now.getTime() + retention) },
      $unset: { email: 1, items: 1 },
    }, { upsert: true, setDefaultsOnInsert: false });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
}

async function recoveryForPayment(key, token, user, email, quote) {
  const keys = [];
  if (validKey(key, 32)) keys.push({ checkoutKey: digest(key) });
  if (validKey(token, 64)) keys.push({ linkKey: digest(token) });
  if (!keys.length) return null;
  const filter = {
    $or: keys, ...owner(user), status: { $in: ["pending", "sending", "sent", "failed"] },
    expiresAt: { $gt: new Date() },
    ...(!user && { email: normalizeEmail(email) }),
  };
  if (quote.cartId) {
    filter.cartId = quote.cartId;
    filter.cartVersion = quote.cartVersion;
  }
  return Recovery.exists(filter);
}

async function markRecovered(id) {
  if (id) await Recovery.updateOne({ _id: id, status: { $nin: ["purchased", "unsubscribed", "opted-out"] } }, { $set: { status: "purchased" } });
}

function tokenFilter(token) {
  if (!validKey(token, 64)) throw new CheckoutError("This cart link is invalid.", 404);
  return { linkKey: digest(token), expiresAt: { $gt: new Date() } };
}

async function loadRecovery(token, user) {
  const record = await Recovery.findOne({ ...tokenFilter(token), status: { $in: ["sending", "sent"] } }).lean();
  if (!record) throw new CheckoutError("This cart link has expired or the order was placed.", 404);
  if (record.user && String(record.user) !== String(user?._id)) {
    throw new CheckoutError("Sign in with the customer account that received this link.", 401);
  }
  if (record.user) {
    const cart = await Cart.findOne({ _id: record.cartId, user: record.user }).lean();
    if (!cart?.items?.length || checkoutCartVersion(cart) !== record.cartVersion) {
      throw new CheckoutError("This cart has changed. Open your current cart to continue.", 409);
    }
    return { accountCart: true };
  }
  const products = await Product.find({
    _id: { $in: record.items.map(item => item.productId) }, status: { $in: ["published", "low quantity"] },
    stockQuantity: { $gt: 0 }, isActive: { $ne: false },
  }).select("name imageURL price stockQuantity attributes").lean();
  const byId = new Map(products.map(product => [String(product._id), product]));
  const items = [];
  for (const item of record.items) {
    const product = byId.get(String(item.productId));
    if (!product || item.quantity > product.stockQuantity) continue;
    const attributes = item.attributes instanceof Map ? Object.fromEntries(item.attributes) : item.attributes || {};
    const sellable = Object.entries(attributes).every(([name, value]) => (product.attributes || []).some(option =>
      option.name === name && option.value === value && (option.quantity == null || option.quantity >= item.quantity)
    ));
    if (!sellable) continue;
    const { _id, name, imageURL, price, stockQuantity } = product;
    items.push({ product: { _id, name, imageURL, price, stockQuantity }, quantity: item.quantity, attributes });
  }
  if (!items.length) throw new CheckoutError("The items in this cart are no longer available.", 409);
  return { accountCart: false, items, unavailable: record.items.length - items.length };
}

async function optOutFromLink(token) {
  const result = await Recovery.updateOne({
    ...tokenFilter(token), status: { $in: ["sending", "sent", "opted-out", "unsubscribed", "failed"] },
  }, { $set: { status: "unsubscribed" }, $unset: { items: 1, email: 1 } });
  if (!result.matchedCount) throw new CheckoutError("This reminder link has expired.", 404);
}

let running = false;
async function sendRecoveryReminders() {
  if (running || !readyToSend() || mongoose.connection.readyState !== 1) return;
  running = true;
  try {
    const { enabled, delayHours } = await recoverySettings();
    if (!enabled || !delayHours) return;
    const now = new Date();
    const records = await Recovery.find({
      status: "pending", lastActivity: { $lte: new Date(now.getTime() - delayHours * hour) }, expiresAt: { $gt: now },
    }).sort({ lastActivity: 1 }).limit(25).lean();
    for (const record of records) {
      try { await sendReminder(record); }
      catch (error) { console.error("Cart reminder processing failed:", String(record._id), error.code || error.name); }
    }
  } finally {
    running = false;
  }
}

async function sendReminder(record) {
  const filter = { _id: record._id, status: "pending", lastActivity: record.lastActivity };
  const contact = record.user && await User.findOne({ _id: record.user, isActive: true, role: "user" }).select("email").lean();
  const cart = record.cartId && await Cart.findOne({ _id: record.cartId, user: record.user }).lean();
  const purchased = await Order.exists({
    createdAt: { $gte: record.lastActivity },
    ...(record.user ? { user: record.user } : { "address.email": record.email }),
  });
  if (purchased || (record.user && (!contact || contact.email.toLowerCase() !== record.email || !cart || checkoutCartVersion(cart) !== record.cartVersion))) {
    return Recovery.updateOne(filter, { $set: { status: purchased ? "purchased" : "superseded" } });
  }
  if (await PendingOrder.exists({ recoveryId: record._id, capturedPaymentId: { $type: "string" }, completedOrder: null })) {
    return Recovery.updateOne(filter, { $set: { status: "superseded" } });
  }
  const linkToken = crypto.randomBytes(32).toString("hex");
  const claim = await Recovery.updateOne(filter, { $set: { status: "sending", linkKey: digest(linkToken) } });
  if (!claim.modifiedCount) return;
  let status = "failed";
  try {
    const date = new Date().toISOString().slice(0, 10);
    await ReminderClaim.create({ _id: digest(date + ":" + record.email), expiresAt: new Date(Date.now() + 48 * hour) });
    if (!await Recovery.exists({ _id: record._id, status: "sending" })) return;
    const origin = storefrontOrigin();
    const cartUrl = `${origin}/recover-cart#${linkToken}`;
    const optOutUrl = `${origin}/recover-cart#unsubscribe-${linkToken}`;
    await mailSender(record.email, "Your PITBULL cart is ready", `<p>You asked PITBULL to remind you about your cart.</p>
<p><a href="${cartUrl}">Open your cart</a> to check availability and today’s prices.</p>
<p><a href="${optOutUrl}">Stop reminders for this cart</a></p>`);
    status = "sent";
  } catch (error) {
    if (error.code === 11000) status = "superseded";
    else console.error("Cart reminder could not be sent:", String(record._id), error.code || error.name);
  } finally {
    await Recovery.updateOne({ _id: record._id, status: "sending" }, { $set: { status } });
  }
}

function startCartRecovery() {
  // Serverless instances don't keep timers alive; Vercel Cron calls /api/cron/cart-recovery instead.
  if (process.env.VERCEL) return;
  const run = () => sendRecoveryReminders().catch(error => console.error("Cart recovery unavailable:", error.code || error.name));
  run();
  setInterval(run, 5 * 60 * 1000).unref();
}

module.exports = {
  RECOVERY_SETTING, recoverySettings, saveRecoverySettings, readyToSend, captureRecovery, cancelRecovery,
  recoveryForPayment, markRecovered, loadRecovery, optOutFromLink, sendRecoveryReminders, startCartRecovery,
};
