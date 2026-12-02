const mongoose = require("mongoose");

const { Schema } = mongoose;

// Returns an error message when a coupon's discount value is out of range.
// Percentages must be 1-100; fixed amounts must be non-negative.
function couponValueError(type, value) {
  const number = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof number !== "number" || !Number.isFinite(number)) return "Enter a numeric discount value.";
  if (type === "percentage" && (number < 1 || number > 100)) return "Percentage discounts must be between 1 and 100.";
  if (number < 0) return "Discount value cannot be negative.";
  return null;
}

const couponSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    description: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ["percentage", "fixed"],
      required: true,
    },
    value: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: {
        validator: function (value) {
          // On update queries the document type is only known if the update sets it.
          const type = this instanceof mongoose.Query
            ? (this.getUpdate()?.$set?.type ?? this.getUpdate()?.type)
            : this.type;
          return !couponValueError(type, value);
        },
        message: "Percentage discounts must be between 1 and 100.",
      },
    },
    minimumPurchaseAmount: {
      type: Number,
      default: 0,
    },
    used: {
      type: Number,
      default: 0,
    },
    maximumUses: {
      type: Number,
      default: null,
    },
    expirationDate: {
      type: Date,
      required: function() {
        return !this.isFirstOrder && !this.rewardOwner;
      },
    },
    startDate: {
      type: Date,
      default: null,
    },
    isFlashSale: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isFirstOrder: {
      type: Boolean,
      default: false,
    },
    rewardOwner: { type: Schema.Types.ObjectId, ref: "User", index: true },
    applicableProducts: {
      type: [{ type: Schema.Types.ObjectId, ref: "Product" }],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Coupon", couponSchema);
module.exports.couponValueError = couponValueError;
