const mongoose = require("mongoose");
const User = require("./userModel");
const Product = require("./productModel");

const { Schema } = mongoose;

const reviewSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: User,
      required: false,
    },
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
    },
    product: {
      type: Schema.Types.ObjectId,
      ref: Product,
      required: [true, "Product reference is required"],
    },
    order: {
      type: Schema.Types.ObjectId,
      ref: "Order",
    },
    verifiedPurchase: { type: Boolean, default: false },
    rating: {
      type: Number,
      required: [true, "Rating is required"],
      min: [1, "Rating must be at least 1"],
      max: [5, "Rating must be at most 5"],
    },
    title: {
      type: String,
      required: [true, "Review title is required"],
      trim: true,
      maxlength: [100, "Title cannot exceed 100 characters"],
    },
    body: {
      type: String,
      required: [true, "Review body is required"],
      trim: true,
      maxlength: [1000, "Review body cannot exceed 1000 characters"],
    },
    // New field to track review updates
    isUpdated: {
      type: Boolean,
      default: false
    },
    images: {
      type: [String],
      default: []
    }
  },
  { 
    timestamps: true
  }
);

reviewSchema.index({ product: 1, createdAt: -1, _id: -1 });
reviewSchema.index({ product: 1, user: 1 });
reviewSchema.index({ product: 1, order: 1 });

module.exports = mongoose.model("Review", reviewSchema);
