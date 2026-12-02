const mongoose = require("mongoose");
const { Schema } = mongoose;

const PendingOrderSchema = new Schema(
  {
    razorpay_order_id: { type: String, required: true, unique: true },
    isGuest: { type: Boolean, default: false },
    user: { type: Schema.Types.ObjectId, ref: "User" }, // If logged in
    payload: { type: Schema.Types.Mixed }, // Stores address, items, notes, guestEmail, etc.
    quote: { type: Schema.Types.Mixed, select: false },
    completedOrder: { type: Schema.Types.ObjectId, ref: "Order" },
    capturedPaymentId: String,
    checkoutIssue: String,
    recoveryId: { type: Schema.Types.ObjectId, index: true },
    // Lifecycle of a captured payment that could not become an order.
    // Missing means open (older records). "refunded" is final.
    status: { type: String, enum: ["open", "refunding", "refund_failed", "refunded"] },
    refundReason: String,
    refundClaimedAt: Date,
    refundId: String,
    refundAmount: Number, // minor units (paise/cents)
    refundedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model("PendingOrder", PendingOrderSchema);
