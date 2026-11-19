const mongoose = require("mongoose");

const storeEnquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    company: { type: String, trim: true, maxlength: 160, default: "" },
    country: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, required: true, trim: true, maxlength: 40 },
    type: {
      type: String,
      required: true,
      enum: ["Product guidance", "Bulk order", "Distributor enquiry", "Showroom visit"],
    },
    sku: { type: String, trim: true, maxlength: 100, default: "" },
    quantity: { type: String, trim: true, maxlength: 160, default: "" },
    message: { type: String, required: true, trim: true, maxlength: 5000 },
    attachment: {
      filename: { type: String, default: "" },
      originalName: { type: String, default: "" },
      contentType: { type: String, default: "" },
      size: { type: Number, default: 0 },
    },
    status: {
      type: String,
      enum: ["new", "in_progress", "quoted", "converted", "closed"],
      default: "new",
      index: true,
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    staffNotes: { type: String, trim: true, maxlength: 5000, default: "" },
  },
  { timestamps: true }
);

storeEnquirySchema.index({ createdAt: -1 });
storeEnquirySchema.index({ email: 1 });

module.exports = mongoose.model("StoreEnquiry", storeEnquirySchema);
