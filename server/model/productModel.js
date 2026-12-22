const mongoose = require("mongoose");
const Category = require("./categoryModel");
const { Schema } = mongoose;

const productsSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },
    sku: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 80,
      sparse: true,
      unique: true,
    },
    managerId: {
      type: String,
      required: [false, "Manager ID is required"],
    },
    description: {
      type: String,
      required: [true, "Product description is required"],
      trim: true,
      maxlength: 125, // Short description limit
    },
    longDescription: {
      type: String,
      required: false,
      trim: true,
      default: '',
    },
    stockQuantity: {
      type: Number, 
      required: [true, "Stock quantity is required"],
      min: [0, "Stock quantity cannot be negative"],
    },
    shippingWeightGrams: { type: Number, min: 1, max: 100000, validate: value => value == null || Number.isInteger(value) },
    category: {
      type: Schema.Types.ObjectId,
      ref: Category,
      required: [true, "Category is required"],
    },
    imageURL: {
      type: String,
      required: [true, "Image URL is required"],
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },
    costPrice: {
      type: Number,
      required: false, // Make optional for backward compatibility
      min: [0, "Cost price cannot be negative"],
      default: 0,
    },
    markup: {
      type: Number,
      default: 0,
      min: [0, "Markup cannot be negative"],
    },
    status: {
      type: String,
      enum: {
        values: [
          "draft",
          "published", 
          "out of stock", 
          "low quantity", 
          "unpublished"
        ],
        message: "{VALUE} is not a valid status"
      },
      default: "draft",
    },
    attributes: [{
      name: {
        type: String,
        trim: true,
      },
      value: {
        type: String,
        trim: true,
      },
      isHighlight: {
        type: Boolean,
        default: false,
      },
      quantity: {
        type: Number,
        default: 0,
        min: [0, "Attribute quantity cannot be negative"],
      },
      imageIndex: {
        type: Number,
        default: 1,
        min: [1, "Image index must be at least 1"],
      },
      // Swatch colour for a Colour option, as #rgb or #rrggbb. Empty for everything else.
      hex: {
        type: String,
        trim: true,
        default: "",
        validate: {
          validator: (value) => !value || /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value),
          message: "Colour must be a hex code like #1a2b3c",
        },
      },
    }],
    safetyBadges: { type: [String], default: [] },
    application: { type: [String], default: [] },
    industries: { type: [String], default: [] },
    // One line per feature, shown in the product page's "All safety & construction features" panel.
    features: { type: [String], default: [] },
    featurePoints: [{
      title: { type: String, trim: true, maxlength: 40 },
      value: { type: String, trim: true, maxlength: 160 },
    }],
    technicalOverview: {
      safetyStandard: { type: String, trim: true, default: "" },
      toeProtection: { type: String, trim: true, default: "" },
      midsole: { type: String, trim: true, default: "" },
      construction: { type: String, trim: true, default: "" },
      outsole: { type: String, trim: true, default: "" },
      referenceWeight: { type: String, trim: true, default: "" },
      sizeRange: { type: String, trim: true, default: "" },
       technicalImageURL: { type: String, trim: true, default: "" },
    },
    moreImageURL: [{
      type: String,
      // validate: {
      //   validator: function(v) {
      //     return /^https?:\/\/.+/.test(v);
      //   },
      //   message: props => `${props.value} is not a valid URL!`
      // }
    }],
    isActive: {
      type: Boolean,
      default: true,
    },
    rating: {
      type: Number,
      default: 0,
      min: [0, "Rating cannot be negative"],
      max: [5, "Rating cannot exceed 5"],
    },
    numberOfReviews: {
      type: Number,
      default: 0,
      min: [0, "Number of reviews cannot be negative"],
    },
    offer: {
      type: Number,
      default: 0,
      min: [0, "Offer percentage cannot be negative"],
      max: [100, "Offer percentage cannot exceed 100"],
    },
    // Frequently Asked Questions specific to this product
    faqs: [
      {
        question: { type: String, trim: true, default: "" },
        answer: { type: String, trim: true, default: "" },
      },
    ],
    // HSN Code for tax classification
    hsnCode: {
      type: String,
      trim: true,
      default: "",
    },
    // GST percentage
    gstPercent: {
      type: Number,
      default: 0,
      min: [0, "GST percentage cannot be negative"],
      max: [100, "GST percentage cannot exceed 100"],
    },
    // Batch number for inventory tracking
    batchNo: {
      type: String,
      trim: true,
      default: "",
    },
    // Expiry date for perishable products
    expiryDate: {
      type: Date,
      default: null,
    },
  },
  { 
    timestamps: true
  }
);

// Correctly define database indexes for performance
productsSchema.index({ name: 1 });
productsSchema.index({ category: 1 });
productsSchema.index({ status: 1 });
productsSchema.index({ status: 1, createdAt: -1, _id: 1 });
productsSchema.index({ price: 1 });
productsSchema.index({ stockQuantity: 1, _id: 1 });

const Products = mongoose.model("Products", productsSchema);

module.exports = Products;











































// const mongoose = require("mongoose");
// const Category = require("../model/categoryModel");
// const { Schema } = mongoose;

// const productsSchema = new Schema(
//   {
//     name: {
//       type: String,
//     },
//     managerId: {
//       type: String,
//     },
//     description: {
//       type: String,
//     },
//     stockQuantity: {
//       type: Number,
//     },
//     category: {
//       type: Schema.Types.ObjectId,
//       ref: Category,
//     },
//     imageURL: {
//       type: String,
//     },
//     price: {
//       type: Number,
//     },
//     markup: {
//       type: Number,
//     },
//     status: {
//       type: String,
//       enum: [
//         "draft",
//         "published",
//         "out of stock",
//         "low quantity",
//         "unpublished",
//       ],
//     },
//     attributes: [
//       {
//         name: {
//           type: String,
//         },
//         value: {
//           type: String,
//         },
//         isHighlight: {
//           type: Boolean,
//         },
//         quantity: {
//           type: Number,
//           default: '0',
//         },
//         imageIndex: {
//           type: Number,
//           default: '1',
//         },
//       },
//     ],
//     moreImageURL: [
//       {
//         type: String,
//       },
//     ],
//     isActive: {
//       type: Boolean,
//     },
//     rating: {
//       type: Number,
//     },
//     numberOfReviews: {
//       type: Number,
//     },
//     offer: {
//       type: Number,
//     },
//   },
//   { timestamps: true }
// );

// const Products = mongoose.model("Products", productsSchema);

// module.exports = Products;
