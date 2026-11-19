const mongoose = require("mongoose");
const Product = require("../../model/productModel");
const transactionResult = require("../../util/transactionResult");
const { CheckoutError } = require("../../util/storeMarkets");
const { productStatus } = require("../../util/storefrontSeo");
const { Cart, Wishlist, findOrStartList, addCartSelection } = require("../../util/shoppingLists");

async function mergeShoppingLists(req, res) {
  res.set("Cache-Control", "no-store");
  const { accountId, cartItems, wishlistItems } = req.body || {};
  if (req.user.role !== "user" || accountId !== String(req.user._id)) {
    return res.status(403).json({ error: "Sign in to the customer account receiving these items." });
  }
  if (!Array.isArray(cartItems) || !Array.isArray(wishlistItems) || cartItems.length > 100 || wishlistItems.length > 100) {
    return res.status(400).json({ error: "Transfer up to 100 cart and 100 wishlist selections at a time." });
  }
  try {
    const result = await transactionResult(async (session) => {
      const cartRejected = [];
      const wishlistRejected = [];
      if (cartItems.length) {
        const cart = await findOrStartList(Cart, req.user._id, session);
        for (const [index, input] of cartItems.entries()) {
          try {
            await addCartSelection(cart, input, true);
          } catch (error) {
            if (!(error instanceof CheckoutError)) throw error;
            cartRejected.push(index);
          }
        }
        if (cart.isModified("items")) await cart.save({ session });
      }
      if (wishlistItems.length) {
        const wishlist = await findOrStartList(Wishlist, req.user._id, session);
        const ids = wishlistItems.filter(id => typeof id === "string" && /^[a-f\d]{24}$/i.test(id));
        const products = await Product.find({ _id: { $in: ids }, status: productStatus, isActive: { $ne: false } })
          .select("_id").session(session).lean();
        const visible = new Set(products.map(product => String(product._id)));
        const saved = new Set(wishlist.items.map(item => String(item.product)));
        for (const [index, product] of wishlistItems.entries()) {
          if (saved.has(product)) continue;
          if (!visible.has(product)) {
            wishlistRejected.push(index);
            continue;
          }
          wishlist.items.push({ product });
          saved.add(product);
        }
        if (wishlist.isModified("items")) await wishlist.save({ session });
      }
      return { cartRejected, wishlistRejected };
    });
    return res.json(result);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "Your shopping lists changed. Try again." });
    console.error("Could not transfer shopping lists:", error.code || error.name);
    return res.status(503).json({ error: "Your guest items could not be transferred." });
  }
}

module.exports = { mergeShoppingLists };
