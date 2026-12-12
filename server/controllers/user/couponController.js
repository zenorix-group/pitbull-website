const Coupon = require("../../model/couponModel");
const Cart = require("../../model/cartModel");
const mongoose = require("mongoose");
const { isCouponAvailable, couponMatchesBuyer } = require("../../util/couponAvailability");

const getCoupons = async (req, res) => {
  try {
    const currentDate = new Date();

    const coupons = await Coupon.find({
      rewardOwner: null,
      isActive: true,
      $and: [
        { $or: [{ startDate: { $exists: false } }, { startDate: null }, { startDate: { $lte: currentDate } }] },
        { $or: [{ expirationDate: { $exists: false } }, { expirationDate: null }, { expirationDate: { $gt: currentDate } }] },
        { $or: [{ maximumUses: null }, { maximumUses: { $exists: false } }, { maximumUses: 0 }, { $expr: { $lt: ["$used", "$maximumUses"] } }] },
      ],
    });

    return res.status(200).json({ coupons });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const applyCoupon = async (req, res) => {
  try {
    const { code } = req.body;
    const currentDate = new Date();

    const coupon = await Coupon.findOne({
      code: typeof code === "string" ? code.trim().toUpperCase() : "",
    });

    if (!coupon) {
      throw Error("Coupon not found!!");
    }

    if (!coupon.isActive) throw Error("Coupon is inactive");
    if (coupon.startDate && new Date(coupon.startDate) > currentDate) throw Error("This promotion has not started yet");
    if (coupon.expirationDate && new Date(coupon.expirationDate) <= currentDate) throw Error("Coupon has expired");
    if (Number(coupon.maximumUses) > 0 && coupon.used >= coupon.maximumUses) throw Error("Coupon Usage Limit Reached");

    const _id = req.user._id;
    if (!couponMatchesBuyer(coupon, _id)) throw Error("Coupon not found.");

    const User = require("../../model/userModel");
    const user = await User.findById(_id);
    if (!user) {
      throw Error("User not found");
    }

    // CHECK FOR FIRST ORDER ONLY COUPONS
    if (coupon.isFirstOrder) {
      if (user.hasPlacedFirstOrder || user.firstOrderOfferUsed) {
        throw Error("This coupon is only valid for your first order!");
      }
      const Order = require("../../model/orderModel");
      const existingOrder = await Order.findOne({ user: _id, status: { $ne: "canceled" } });
      if (existingOrder) {
        throw Error("This coupon is only valid for your first order!");
      }
    }

    const cart = await Cart.findOne({ user: _id }).populate("items.product", {
      name: 1,
      price: 1,
      markup: 1,
    });

    if (!cart) {
      throw Error("Cart not found!");
    }

    // Check if coupon is already applied
    const alreadyApplied = cart.appliedCoupons.some(c => c.code.toLowerCase() === coupon.code.toLowerCase());
    if (alreadyApplied) {
      throw Error("Voucher code already applied!");
    }

    // Checkout allows one store coupon per order (rewards vouchers can be
    // combined with it), so reject a second store coupon here too.
    if (!coupon.rewardOwner && cart.appliedCoupons.length > 0) {
      const appliedCodes = cart.appliedCoupons.map((c) => c.code);
      const appliedStoreCoupon = await Coupon.findOne({
        code: { $in: appliedCodes },
        rewardOwner: null,
      }).select("code");
      if (appliedStoreCoupon) {
        throw Error(`Only one discount code can be used per order. Remove ${appliedStoreCoupon.code} to use this one.`);
      }
    }

    const hasApplicableProducts = coupon.applicableProducts && coupon.applicableProducts.length > 0;
    let applicableSum = 0;
    let hasMatchingProduct = false;

    // We only apply this coupon to products that match
    cart.items.forEach((item) => {
      if (item.product) {
        const isApplicable = !hasApplicableProducts || coupon.applicableProducts.some(
          (pId) => pId.toString() === item.product._id.toString()
        );
        if (isApplicable) {
          applicableSum += item.product.price * item.quantity;
          hasMatchingProduct = true;
        }
      }
    });

    if (hasApplicableProducts && !hasMatchingProduct) {
      throw Error("This coupon is not applicable to any products in your cart.");
    }

    if (applicableSum < coupon.minimumPurchaseAmount) {
      throw Error(`Coupon Minimum Purchase Amount of AED ${coupon.minimumPurchaseAmount} is not reached for applicable products`);
    }

    // Apply the discount to eligible products
    let totalDiscountAdded = 0;
    cart.items.forEach((item) => {
      if (item.product) {
        const isApplicable = !hasApplicableProducts || coupon.applicableProducts.some(
          (pId) => pId.toString() === item.product._id.toString()
        );

        if (isApplicable) {
          let itemDiscount = 0;
          const lineTotal = item.product.price * item.quantity;

          if (coupon.type === "percentage") {
            itemDiscount = Math.round((lineTotal * coupon.value) / 100);
          } else {
            // Proportional distribution for fixed coupons
            itemDiscount = Math.round((lineTotal / applicableSum) * coupon.value);
          }

          // Cap discount at item total
          itemDiscount = Math.min(itemDiscount, lineTotal);

          // Update item discount (or overwrite if this coupon gives a higher discount)
          // To prevent multiple coupons discounting the same product in stacks,
          // we can just associate the product with this new coupon
          item.discount = itemDiscount;
          item.appliedCouponCode = coupon.code;
          totalDiscountAdded += itemDiscount;
        }
      }
    });

    // Add to appliedCoupons list
    cart.appliedCoupons.push({
      coupon: coupon._id,
      code: coupon.code,
      discount: totalDiscountAdded,
      type: coupon.type,
      value: coupon.value
    });

    // Recompute cart total discount
    cart.discount = cart.appliedCoupons.reduce((sum, c) => sum + c.discount, 0);

    await cart.save();

    res.status(200).json({
      discount: cart.discount,
      appliedCoupons: cart.appliedCoupons,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const removeCoupon = async (req, res) => {
  try {
    // POST body; the query string is still read so older clients that send
    // ?code= on the new POST route keep working.
    const rawCode = req.body?.code ?? req.query.code;
    const code = typeof rawCode === "string" ? rawCode : "";
    const _id = req.user._id;

    const cart = await Cart.findOne({ user: _id });
    if (!cart) {
      throw Error("Cart not found!");
    }

    if (code) {
      // Remove specific coupon code
      cart.appliedCoupons = cart.appliedCoupons.filter(c => c.code.toLowerCase() !== code.trim().toLowerCase());
      cart.items.forEach(item => {
        if (item.appliedCouponCode && item.appliedCouponCode.toLowerCase() === code.trim().toLowerCase()) {
          item.discount = 0;
          item.appliedCouponCode = null;
        }
      });
    } else {
      // Clear all
      cart.appliedCoupons = [];
      cart.items.forEach(item => {
        item.discount = 0;
        item.appliedCouponCode = null;
      });
    }

    // Recompute total discount
    cart.discount = cart.appliedCoupons.reduce((sum, c) => sum + c.discount, 0);

    await cart.save();

    res.status(200).json({ success: true, discount: cart.discount, appliedCoupons: cart.appliedCoupons });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const getFirstOrderCoupon = async (req, res) => {
  try {
    // optionalAuth sets req.user only for a valid session of an active
    // account; guests and blocked users get no first-order coupon.
    if (!req.user) {
      return res.status(200).json({ coupon: null });
    }
    const _id = req.user._id;
    const user = req.user;
    if ( user.hasPlacedFirstOrder || user.firstOrderOfferUsed) {
      return res.status(200).json({ coupon: null });
    }

    const Order = require("../../model/orderModel");
    const existingOrder = await Order.findOne({ user: _id, status: { $ne: "canceled" } });

    if (existingOrder) {
      return res.status(200).json({ coupon: null });
    }

    const currentDate = new Date();
    const coupons = await Coupon.find({
      rewardOwner: null,
      isFirstOrder: true,
      isActive: true,
    });

    const coupon = coupons.find(
      (c) => isCouponAvailable(c, currentDate)
    ) || null;

    return res.status(200).json({ coupon });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const checkCoupon = async (req, res) => {
  try {
    const { code, subTotal } = req.body;
    const currentDate = new Date();
    const coupon = await Coupon.findOne({
      code: typeof code === "string" ? code.trim().toUpperCase() : "",
    });

    if (!coupon) {
      throw Error("Coupon not found!!");
    }

    if (!coupon.isActive) throw Error("Coupon is inactive");
    if (coupon.startDate && new Date(coupon.startDate) > currentDate) throw Error("This promotion has not started yet");
    if (coupon.expirationDate && new Date(coupon.expirationDate) <= currentDate) throw Error("Coupon has expired");
    if (Number(coupon.maximumUses) > 0 && coupon.used >= coupon.maximumUses) throw Error("Coupon Usage Limit Reached");

    const _id = req.user._id;
    if (!couponMatchesBuyer(coupon, _id)) throw Error("Coupon not found.");

    const User = require("../../model/userModel");
    const user = await User.findById(_id);
    if (!user) {
      throw Error("User not found");
    }

    if (coupon.isFirstOrder) {
      if (user.hasPlacedFirstOrder || user.firstOrderOfferUsed) {
        throw Error("This coupon is only valid for your first order!");
      }
      const Order = require("../../model/orderModel");
      const existingOrder = await Order.findOne({ user: _id, status: { $ne: "canceled" } });
      if (existingOrder) {
        throw Error("This coupon is only valid for your first order!");
      }
    }

    let items = [];
    if (req.body.isBuyNow || req.body.productId) {
      const ProductModel = require("../../model/productModel");
      const prodId = req.body.productId || (req.body.product && (req.body.product._id || req.body.product));
      const prod = await ProductModel.findById(prodId);
      if (!prod) {
        throw Error("Product not found!");
      }
      items = [{ product: prod, quantity: req.body.quantity || 1 }];
    } else {
      const Cart = require("../../model/cartModel");
      const cart = await Cart.findOne({ user: _id }).populate("items.product");
      if (!cart) {
        throw Error("Cart not found!");
      }
      items = cart.items;
    }

    const hasApplicableProducts = coupon.applicableProducts && coupon.applicableProducts.length > 0;
    let applicableSum = 0;
    let hasMatchingProduct = false;

    items.forEach((item) => {
      if (item.product) {
        const isApplicable = !hasApplicableProducts || coupon.applicableProducts.some(
          (pId) => pId.toString() === item.product._id.toString()
        );
        if (isApplicable) {
          applicableSum += item.product.price * item.quantity;
          hasMatchingProduct = true;
        }
      }
    });

    if (hasApplicableProducts && !hasMatchingProduct) {
      throw Error(req.body.isBuyNow ? "This coupon is not applicable to this product." : "This coupon is not applicable to any products in your cart.");
    }

    if (applicableSum < coupon.minimumPurchaseAmount) {
      throw Error(`Coupon Minimum Purchase Amount of AED ${coupon.minimumPurchaseAmount} is not reached for applicable products`);
    }

    if (hasApplicableProducts) {
      if (coupon.type === "percentage") {
        coupon.value = Math.round((applicableSum * coupon.value) / 100);
        coupon.type = "fixed";
      } else {
        coupon.value = Math.min(coupon.value, applicableSum);
        coupon.type = "fixed";
      }
    } else {
      if (coupon.type === "fixed") {
        coupon.value = Math.min(coupon.value, applicableSum);
      }
    }

    res.status(200).json({ coupon });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const getProductCoupons = async (req, res) => {
  try {
    const { productId } = req.params;
    const currentDate = new Date();

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({ error: "Invalid product ID" });
    }

    const prodObjectId = new mongoose.Types.ObjectId(productId);

    const coupons = await Coupon.find({
      rewardOwner: null,
      isActive: true,
      $or: [
        { expirationDate: { $exists: false } },
        { expirationDate: null },
        { expirationDate: { $gt: currentDate } }
      ],
      $and: [
        {
          $or: [
            { startDate: { $exists: false } },
            { startDate: null },
            { startDate: { $lte: currentDate } },
          ],
        },
        {
          $or: [
            { maximumUses: null },
            { maximumUses: { $exists: false } },
            { maximumUses: 0 },
            { $expr: { $lt: ["$used", "$maximumUses"] } }
          ]
        },
        {
          $or: [
            { applicableProducts: { $size: 0 } },
            { applicableProducts: { $exists: false } },
            { applicableProducts: prodObjectId },
            { applicableProducts: productId }
          ]
        }
      ]
    });

    res.status(200).json({ coupons });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

module.exports = {
  getCoupons,
  applyCoupon,
  removeCoupon,
  getFirstOrderCoupon,
  checkCoupon,
  getProductCoupons,
};

