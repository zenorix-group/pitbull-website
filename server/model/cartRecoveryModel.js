const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  checkoutKey: { type: String, required: true, unique: true },
  linkKey: { type: String, unique: true, sparse: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  email: String,
  revision: { type: Number, default: 0 },
  cartId: mongoose.Schema.Types.ObjectId,
  cartVersion: String,
  items: [{ _id: false, productId: mongoose.Schema.Types.ObjectId, quantity: Number, attributes: { type: Map, of: String } }],
  status: { type: String, enum: ["pending", "sending", "sent", "failed", "opted-out", "unsubscribed", "purchased", "superseded"], required: true },
  lastActivity: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });
schema.index({ status: 1, lastActivity: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const claimSchema = new mongoose.Schema({ _id: String, expiresAt: Date });
claimSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = {
  Recovery: mongoose.model("CartRecovery", schema),
  ReminderClaim: mongoose.model("CartReminderClaim", claimSchema),
};
