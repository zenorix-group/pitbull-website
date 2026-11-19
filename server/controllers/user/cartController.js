const mongoose = require("mongoose");
const { Cart, findOrStartList, addCartSelection, checkCartSelection } = require("../../util/shoppingLists");
const { CheckoutError } = require("../../util/storeMarkets");
const { isCouponAvailable, couponMatchesBuyer } = require("../../util/couponAvailability");

const getUpdatedCartHelper = async (userId) => {
  let cart = await Cart.findOne({ user: userId })
    .populate({ path: "items.product", transform: (product, id) => product || { _id: id }, select: {
      name: 1,
      imageURL: 1,
      price: 1,
      markup: 1,
      stockQuantity: 1,
      attributes: 1,
      status: 1,
    } });

  if (cart && cart.appliedCoupons && cart.appliedCoupons.length > 0) {
    const Coupon = require("../../model/couponModel");
    const Order = require("../../model/orderModel");
    const User = require("../../model/userModel");

    const currentDate = new Date();
    let cartChanged = false;

    // Reset item discount fields before recalculation
    cart.items.forEach(item => {
      item.discount = 0;
      item.appliedCouponCode = null;
    });

    const validCoupons = [];

    for (const applied of cart.appliedCoupons) {
      const couponDoc = await Coupon.findById(applied.coupon);
      let isValid = true;
      let reason = "";

      if (!isCouponAvailable(couponDoc, currentDate) || !couponMatchesBuyer(couponDoc, userId)) {
        isValid = false;
        reason = "Coupon is inactive, not started, expired, or fully used";
      } else if (couponDoc.isFirstOrder) {
        const existingOrder = await Order.findOne({ user: userId, status: { $ne: "canceled" } });
        const user = await User.findById(userId);
        if (existingOrder || (user && (user.hasPlacedFirstOrder || user.firstOrderOfferUsed))) {
          isValid = false;
          reason = "First order coupon is only valid for your first order";
        }
      }

      if (isValid) {
        const hasApplicableProducts = couponDoc.applicableProducts && couponDoc.applicableProducts.length > 0;
        let applicableSum = 0;
        let hasMatchingProduct = false;

        cart.items.forEach(item => {
          if (Number.isFinite(item.product?.price)) {
            const isApplicable = !hasApplicableProducts || couponDoc.applicableProducts.some(
              (pId) => pId.toString() === item.product._id.toString()
            );
            if (isApplicable) {
              applicableSum += item.product.price * item.quantity;
              hasMatchingProduct = true;
            }
          }
        });

        if (hasApplicableProducts && !hasMatchingProduct) {
          isValid = false;
          reason = "Cart does not contain any products applicable to this coupon";
        } else if (applicableSum < couponDoc.minimumPurchaseAmount) {
          isValid = false;
          reason = "Minimum purchase amount not reached for applicable products";
        } else {
          // Calculate item-level discounts
          let couponTotalDiscount = 0;
          cart.items.forEach(item => {
            if (Number.isFinite(item.product?.price)) {
              const isApplicable = !hasApplicableProducts || couponDoc.applicableProducts.some(
                (pId) => pId.toString() === item.product._id.toString()
              );

              if (isApplicable) {
                let itemDiscount = 0;
                const lineTotal = item.product.price * item.quantity;

                if (couponDoc.type === "percentage") {
                  itemDiscount = Math.round((lineTotal * couponDoc.value) / 100);
                } else {
                  itemDiscount = Math.round((lineTotal / applicableSum) * couponDoc.value);
                }

                itemDiscount = Math.min(itemDiscount, lineTotal);
                item.discount = itemDiscount;
                item.appliedCouponCode = couponDoc.code;
                couponTotalDiscount += itemDiscount;
              }
            }
          });

          if (applied.discount !== couponTotalDiscount) {
            applied.discount = couponTotalDiscount;
            cartChanged = true;
          }
          validCoupons.push(applied);
        }
      }

      if (!isValid) {
        console.log(`Removing coupon ${applied.code} from cart for user ${userId} because: ${reason}`);
        cartChanged = true;
      }
    }

    if (cart.appliedCoupons.length !== validCoupons.length) {
      cart.appliedCoupons = validCoupons;
      cartChanged = true;
    }

    const totalDiscount = cart.appliedCoupons.reduce((sum, c) => sum + c.discount, 0);
    if (cart.discount !== totalDiscount) {
      cart.discount = totalDiscount;
      cartChanged = true;
    }

    if (cartChanged) {
      await cart.save();
      // refetch to get clean populated state
      cart = await Cart.findOne({ user: userId })
        .populate({ path: "items.product", transform: (product, id) => product || { _id: id }, select: {
          name: 1,
          imageURL: 1,
          price: 1,
          markup: 1,
          stockQuantity: 1,
          attributes: 1,
          status: 1,
        } });
    }
  }

  return cart;
};


function cartAction(action) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      return res.json(await action(req, req.user._id));
    } catch (error) {
      if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
      if (error.code === 11000 || error.name === "VersionError") {
        return res.status(409).json({ error: "Your cart changed. Reload it and try again." });
      }
      console.error("Cart request failed:", error.code || error.name);
      return res.status(503).json({ error: "Your cart is temporarily unavailable." });
    }
  };
}

const validId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const getCart = cartAction(async (_req, user) => ({ cart: await getUpdatedCartHelper(user) }));

const addToCart = cartAction(async (req, user) => {
  await mongoose.connection.transaction(async (session) => {
    const cart = await findOrStartList(Cart, user, session);
    await addCartSelection(cart, req.body);
    await cart.save({ session });
  });
  return { cart: await getUpdatedCartHelper(user) };
});

const deleteCart = cartAction(async (req, user) => {
  const { id } = req.params;
  if (!validId(id)) throw new CheckoutError("Cart not found.", 404);
  const cartItem = await Cart.findOneAndDelete({ _id: id, user });
  if (!cartItem) throw new CheckoutError("Cart not found.", 404);
  return { cartItem };
});

function changeLine(delta) {
  return cartAction(async (req, user) => {
    const { cartId, productId } = req.params;
    const itemId = req.query.itemId;
    if (!validId(cartId) || !validId(productId) || (itemId !== undefined && !validId(itemId))) {
      throw new CheckoutError("Cart item not found.", 404);
    }
    await mongoose.connection.transaction(async (session) => {
      const cart = await Cart.findOne({ _id: cartId, user }).session(session);
      if (!cart) throw new CheckoutError("Cart not found.", 404);
      const matches = cart.items.filter(item => String(item.product) === productId &&
        (itemId === undefined || String(item._id) === itemId));
      if (!matches.length) throw new CheckoutError("Cart item not found.", 404);
      if (matches.length > 1) throw new CheckoutError("Choose the specific variant to update.", 409);
      const line = matches[0];
      if (delta === 0) {
        cart.items.pull(line._id);
      } else {
        const quantity = line.quantity + delta;
        if (quantity < 1) throw new CheckoutError("Remove the product to take it out of the cart.");
        if (delta > 0) await checkCartSelection(cart, line, quantity);
        line.quantity = quantity;
      }
      await cart.save({ session });
    });
    return { cart: await getUpdatedCartHelper(user) };
  });
}

module.exports = {
  getCart,
  addToCart,
  deleteCart,
  deleteOneProduct: changeLine(0),
  incrementQuantity: changeLine(1),
  decrementQuantity: changeLine(-1),
};
