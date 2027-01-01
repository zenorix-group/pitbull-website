const mongoose = require("mongoose");
const crypto = require("node:crypto");
const User = require("./userModel");
const Product = require("./productModel");
const Coupon = require("./couponModel");
const Counter = require("./counterModel");

const { Schema } = mongoose;

const AddressSchema = new Schema({
  firstName: {
    type: String,
    required: true,
  },
  lastName: {
    type: String,
    required: true,
  },
  companyName: {
    type: String,
  },
  address: {
    type: String,
  },
  country: {
    type: String,
  },
  regionState: {
    type: String,
  },
  city: {
    type: String,
  },
  pinCode: {
    type: String,
    trim: true,
    maxlength: 20,
  },
  email: {
    type: String,
  },
  phoneNumber: {
    type: String,
  },
  user: {
    type: Schema.Types.ObjectId,
    ref: User,
  },
});

const ProductSchema = new Schema({
  productId: {
    type: Schema.Types.ObjectId,
    ref: Product,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
  },
  totalPrice: {
    type: Number,
    required: true,
  },
  price: {
    type: Number,
    required: true,
  },
  markup: {
    type: Number,
    required: true,
  },
  attributes: {
    type: Map,
    of: String,
  },
  discount: {
    type: Number,
    default: 0,
  },
  appliedCouponCode: {
    type: String,
    default: null,
  },
});

const StatusHistorySchema = new Schema({
  status: {
    type: String,
    enum: [
      "pending",
      "processing",
      "shipped",
      "delivered",
      "canceled",
      "return request",
      "return approved",
      "return rejected",
      "pickup completed",
      "returned",
    ],
    default: "pending",
  },
  date: {
    type: Date,
    default: Date.now,
  },
  description: {
    type: String,
  },
  trackingId: {
    type: String,
  },
  reason: {
    type: String,
  },
});

const OrderSchema = new Schema(
  {
    orderId: {
      type: Number,
      unique: true,
    },
    // Random order ID the customer types to track an order. orderId is
    // sequential, so on its own it must never open an order.
    publicId: {
      type: String,
      unique: true,
      sparse: true,
    },
    invoiceNumber: {
      type: String,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: User,
      // Not required — guest orders won't have a user
    },
    guestEmail: {
      type: String,
    },
    guestPhone: {
      type: String,
    },
    currency: {
      type: String,
      default: "EUR",
    },
    marketCountry: {
      type: String,
    },
    shipment: {
      provider: String,
      courierId: Number,
      carrier: String,
      estimatedDays: Number,
      awb: String,
    },
    exchangeRate: {
      type: Number,
    },
    taxIncluded: {
      type: Boolean,
      default: false,
    },
    taxRate: {
      type: Number,
    },
    rewardsProcessedAt: Date,
    trackingId: {
      type: String,
      default: ""
    },
    status: {
      type: String,
      required: true,
      enum: [
        "pending",
        "processing",
        "shipped",
        "delivered",
        "canceled",
        "return request",
        "return approved",
        "return rejected",
        "pickup completed",
        "returned",
      ],
      default: "pending",
    },
    statusHistory: [StatusHistorySchema],
    address: AddressSchema,
    deliveryDate: {
      type: Date,
      default: () => {
        const currentDate = new Date();
        currentDate.setDate(currentDate.getDate() + 7); // For a week
        return currentDate;
      },
    },
    subTotal: {
      type: Number,
    },
    shipping: {
      type: Number,
      default: 0,
    },
    tax: {
      type: Number,
    },
    totalPrice: {
      type: Number,
      required: true,
    },
    products: [ProductSchema],
    paymentMode: {
      type: String,
      required: true,
      enum: ["cashOnDelivery", "razorPay", "myWallet"],
    },
    totalQuantity: {
      type: Number,
      min: 0,
    },
    notes: {
      type: String,
    },
    coupon: {
      type: Schema.Types.ObjectId,
      ref: Coupon,
    },
    couponCode: {
      type: String,
    },
    discount: {
      type: Number,
    },
    couponType: {
      type: String,
    },
    appliedCoupons: [
      {
        coupon: {
          type: Schema.Types.ObjectId,
          ref: Coupon,
        },
        code: {
          type: String,
        },
        discount: {
          type: Number,
          default: 0,
        },
        type: {
          type: String,
        },
        value: {
          type: Number,
        },
      },
    ],
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ status: 1, rewardsProcessedAt: 1, createdAt: 1 });
OrderSchema.index({ "address.email": 1, createdAt: -1 });
OrderSchema.index({ user: 1, createdAt: -1 });
OrderSchema.index({ "shipment.awb": 1 }, {
  unique: true, partialFilterExpression: { "shipment.awb": { $type: "string" } },
});

async function allocateSequence(model, field, first, session) {
  const counter = await Counter.findOneAndUpdate(
    { model },
    [{ $set: { field, count: { $add: [{ $ifNull: ["$count", first - 1] }, 1] } } }],
    { upsert: true, new: true, session, setDefaultsOnInsert: false },
  );
  return counter.count;
}

// Six digits then two letters, e.g. PB-482739KM. No 0/O or 1/I, so the ID
// survives being read out or retyped.
const ID_DIGITS = "23456789";
const ID_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const pick = (characters, count) => Array.from({ length: count }, () => characters[crypto.randomInt(characters.length)]).join("");
const newPublicId = () => `PB-${pick(ID_DIGITS, 6)}${pick(ID_LETTERS, 2)}`;

OrderSchema.pre("save", async function assignOrderNumbers() {
  if (!this.isNew) return;
  const session = this.$session();
  this.orderId = await allocateSequence("Order", "orderId", 1000, session);
  this.publicId ||= newPublicId();

  // Invoice numbering starts over on April 1 each year.
  const now = new Date();
  const fiscalYear = now.getFullYear() - (now.getMonth() < 3 ? 1 : 0);
  const fiscalLabel = `${String(fiscalYear).slice(-2)}-${String(fiscalYear + 1).slice(-2)}`;
  const invoice = await allocateSequence(`Invoice_FY_${fiscalLabel}`, "invoiceSeq", 1, session);
  this.invoiceNumber = `BMCW/${String(invoice).padStart(3, "0")}/${fiscalLabel}`;
});

OrderSchema.statics.newPublicId = newPublicId;

module.exports = mongoose.model("Order", OrderSchema);
