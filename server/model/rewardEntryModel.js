const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
  referredCustomer: mongoose.Schema.Types.ObjectId,
  coupon: { type: mongoose.Schema.Types.ObjectId, ref: "Coupon" },
  redemptionKey: String,
  type: { type: String, enum: ["purchase", "referral", "redemption"], required: true },
  points: { type: Number, required: true },
}, { timestamps: true });

schema.index({ user: 1, createdAt: -1 });
schema.index({ order: 1, type: 1 }, { unique: true, partialFilterExpression: { order: { $type: "objectId" } } });
schema.index({ referredCustomer: 1 }, { unique: true, partialFilterExpression: { referredCustomer: { $type: "objectId" } } });
schema.index({ user: 1, redemptionKey: 1 }, { unique: true, partialFilterExpression: { redemptionKey: { $type: "string" } } });

module.exports = mongoose.model("RewardEntry", schema);
