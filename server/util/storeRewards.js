const crypto = require("node:crypto");
const { isBaseCurrency } = require("./baseCurrency");
const mongoose = require("mongoose");
const transactionResult = require("./transactionResult");
const Setting = require("../model/settingModel");
const User = require("../model/userModel");
const Order = require("../model/orderModel");
const Payment = require("../model/paymentModel");
const Coupon = require("../model/couponModel");
const Reward = require("../model/rewardEntryModel");
const { CheckoutError } = require("./storeMarkets");

const REWARD_SETTING = "store_rewards";
const returnWindow = 7 * 86400000;
const defaults = { enabled: false, spendPerPoint: 0, referralPoints: 0, redemptionPaise: 0 };

async function readRewards() {
  const setting = await Setting.findOne({ key: REWARD_SETTING }).lean();
  return { ...defaults, ...(setting?.value || {}) };
}

async function saveRewards(value) {
  const { enabled, spendPerPoint, referralPoints, redemptionPaise } = value || {};
  const positive = (amount, max) => Number.isSafeInteger(amount) && amount >= 0 && amount <= max;
  if (typeof enabled !== "boolean" || !positive(spendPerPoint, 1000000) ||
    !positive(referralPoints, 100000) || !positive(redemptionPaise, 10000) ||
    (enabled && (spendPerPoint < 1 || redemptionPaise < 1))) {
    throw new CheckoutError("Set valid earn and redemption rates before enabling rewards.");
  }
  const previous = await readRewards();
  const settings = {
    enabled, spendPerPoint, referralPoints, redemptionPaise,
    enabledSince: nextEnabledSince(previous, enabled),
  };
  await Setting.updateOne({ key: REWARD_SETTING }, { $set: { value: settings } }, { upsert: true });
  return settings;
}

// Orders placed while rewards were switched off never earn points: turning the
// program back on starts a new earning window from now.
function nextEnabledSince(previous, enabled, now = new Date()) {
  if (!enabled) return previous?.enabledSince || null;
  return previous?.enabled && previous.enabledSince ? previous.enabledSince : now;
}

function newCode(bytes) {
  return crypto.randomBytes(bytes).toString("hex").toUpperCase();
}

async function resolveReferral(value) {
  if (!value) return null;
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (typeof value === "string" && !code) return null;
  if (!/^[A-F0-9]{12}$/.test(code)) throw new CheckoutError("Enter a valid referral code or leave it blank.");
  const settings = await readRewards();
  if (!settings.enabled || !settings.referralPoints) throw new CheckoutError("Referrals are currently unavailable. Clear the code to continue.");
  const inviter = await User.findOne({ referralCode: code, role: "user", isActive: true }).select("_id").lean();
  if (!inviter) throw new CheckoutError("That referral code could not be found.");
  return inviter._id;
}

async function accountRewards(userId) {
  const settings = await readRewards();
  let account = await User.findById(userId).select("+rewardPoints +referralCode");
  if (!account) throw new CheckoutError("Account not found.", 404);
  if (settings.enabled && settings.referralPoints && !account.referralCode) {
    await User.updateOne({ _id: userId, referralCode: null }, { $set: { referralCode: newCode(6) } });
    account = await User.findById(userId).select("+rewardPoints +referralCode");
  }
  const [activity, vouchers] = await Promise.all([
    Reward.find({ user: userId }).select("type points order createdAt").sort({ createdAt: -1 })
      .limit(50).populate("order", "orderId").lean(),
    Coupon.find({ rewardOwner: userId, used: 0, isActive: true }).select("code value").sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  return {
    settings: { enabled: settings.enabled, spendPerPoint: settings.spendPerPoint, referralPoints: settings.referralPoints, redemptionPaise: settings.redemptionPaise },
    points: account.rewardPoints || 0, referralCode: settings.enabled && settings.referralPoints ? account.referralCode : undefined, activity, vouchers,
  };
}

async function redeemPoints(userId, points, redemptionKey) {
  if (!Number.isSafeInteger(points) || points < 1) throw new CheckoutError("Enter a whole number of points.");
  if (typeof redemptionKey !== "string" || !/^[a-f\d-]{32,36}$/i.test(redemptionKey)) {
    throw new CheckoutError("Refresh the rewards page before redeeming.");
  }
  const settings = await readRewards();
  const value = points * settings.redemptionPaise / 100;
  return transactionResult(async session => {
    const previous = await Reward.findOne({ user: userId, redemptionKey }).session(session);
    if (previous) {
      if (previous.points !== -points) throw new CheckoutError("This redemption was already submitted for a different amount.", 409);
      const existingVoucher = await Coupon.findById(previous.coupon).session(session);
      return { code: existingVoucher.code, value: existingVoucher.value };
    }
    if (!settings.enabled) throw new CheckoutError("Reward redemption is currently unavailable.");
    if (value > 1000000) throw new CheckoutError("This voucher exceeds the maximum redemption amount.");
    const debit = await User.updateOne({ _id: userId, role: "user", isActive: true, rewardPoints: { $gte: points } },
      { $inc: { rewardPoints: -points } }, { session });
    if (!debit.matchedCount) throw new CheckoutError("There are not enough points in your account.");
    const [voucher] = await Coupon.create([{
      code: `PBR-${newCode(9)}`, description: "PITBULL rewards voucher", type: "fixed",
      value, minimumPurchaseAmount: value, maximumUses: 1, rewardOwner: userId,
    }], { session });
    await Reward.create([{ user: userId, type: "redemption", points: -points, coupon: voucher._id, redemptionKey }], { session });
    return { code: voucher.code, value };
  });
}

function eligibleSpend(order) {
  const rate = !isBaseCurrency(order.currency) ? Number(order.exchangeRate) : 1;
  if (!(rate > 0)) return 0;
  const merchandise = (order.subTotal || 0) - (order.discount || 0);
  const taxFactor = order.taxIncluded ? 1 + (Number(order.taxRate) || 0) / 100 : 1;
  const basePaise = Math.round((merchandise / taxFactor / rate) * 100);
  return Math.max(0, Math.floor(basePaise / 100));
}

async function settleOrder(id, cutoff, settings) {
  return mongoose.connection.transaction(async session => {
    const order = await Order.findOne({ _id: id, status: "delivered", rewardsProcessedAt: null }).session(session);
    if (!order?.user) return;
    const delivered = [...order.statusHistory].reverse().find(entry => entry.status === "delivered");
    if (!delivered?.date || delivered.date > cutoff) return;
    const paid = await Payment.exists({ order: order._id, status: "success" }).session(session);
    if (!paid) return;
    // Updating this record serializes settlement if more than one worker saw the same order.
    order.rewardsProcessedAt = new Date();
    await order.save({ session, validateModifiedOnly: true });
    const buyer = await User.findById(order.user).select("+referredBy +referralRewardedAt").session(session);
    if (!buyer?.isActive || buyer.role !== "user") return;
    const spend = eligibleSpend(order);
    const points = Math.floor(spend / settings.spendPerPoint);
    if (points > 0) {
      await User.updateOne({ _id: buyer._id }, { $inc: { rewardPoints: points } }, { session });
      await Reward.create([{ user: buyer._id, order: order._id, type: "purchase", points }], { session });
    }
    if (spend > 0 && settings.referralPoints && buyer.referredBy && !buyer.referralRewardedAt) {
      const inviter = await User.updateOne({ _id: buyer.referredBy, isActive: true, role: "user" },
        { $inc: { rewardPoints: settings.referralPoints } }, { session });
      if (inviter.matchedCount) {
        await User.updateOne({ _id: buyer._id }, { $set: { referralRewardedAt: new Date() } }, { session });
        await Reward.create([{
          user: buyer.referredBy, referredCustomer: buyer._id, order: order._id,
          type: "referral", points: settings.referralPoints,
        }], { session });
      }
    }
  });
}

let running = false;
async function settleRewards() {
  if (running || mongoose.connection.readyState !== 1) return;
  running = true;
  try {
    const settings = await readRewards();
    if (!settings.enabled || !settings.enabledSince) return;
    const cutoff = new Date(Date.now() - returnWindow);
    const eligible = await Order.aggregate([
      { $match: {
        user: { $type: "objectId" }, status: "delivered", rewardsProcessedAt: null,
        createdAt: { $gte: new Date(settings.enabledSince) },
      } },
      { $match: { $expr: { $let: {
        vars: { delivered: { $filter: { input: { $ifNull: ["$statusHistory", []] }, as: "entry", cond: { $eq: ["$$entry.status", "delivered"] } } } },
        in: { $and: [{ $gt: [{ $size: "$$delivered" }, 0] }, { $lte: [{ $arrayElemAt: ["$$delivered.date", -1] }, cutoff] }] },
      } } } },
      { $lookup: {
        from: Payment.collection.name, localField: "_id", foreignField: "order",
        pipeline: [{ $match: { status: "success" } }, { $limit: 1 }, { $project: { _id: 1 } }], as: "paid",
      } },
      { $match: { "paid.0": { $exists: true } } },
      { $sort: { createdAt: 1, _id: 1 } },
      { $limit: 100 },
      { $project: { _id: 1 } },
    ]).option({ maxTimeMS: 20000 });
    for (const order of eligible) {
      try { await settleOrder(order._id, cutoff, settings); }
      catch (error) { console.error("Could not settle order rewards:", String(order._id), error.message); }
    }
  } finally {
    running = false;
  }
}

function startRewardSettlement() {
  // Serverless instances don't keep timers alive; Vercel Cron calls /api/cron/rewards instead.
  if (process.env.VERCEL) return;
  const run = () => settleRewards().catch(error => console.error("Reward settlement unavailable:", error.message));
  run();
  setInterval(run, 5 * 60 * 1000).unref();
}

module.exports = { REWARD_SETTING, nextEnabledSince, readRewards, saveRewards, resolveReferral, accountRewards, redeemPoints, settleRewards, startRewardSettlement };
