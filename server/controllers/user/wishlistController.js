const mongoose = require("mongoose");
const Product = require("../../model/productModel");
const { productStatus } = require("../../util/storefrontSeo");
const { CheckoutError } = require("../../util/storeMarkets");
const { Wishlist, findOrStartList } = require("../../util/shoppingLists");

const validId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
const readWishlist = (user) => Wishlist.findOne({ user }).populate("items.product", {
  name: 1, imageURL: 1, price: 1, markup: 1, status: 1, stockQuantity: 1, attributes: 1,
});

function wishlistAction(action) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      return res.json(await action(req, req.user._id));
    } catch (error) {
      if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
      if (error.code === 11000) return res.status(409).json({ error: "Your wishlist changed. Try again." });
      console.error("Wishlist request failed:", error.code || error.name);
      return res.status(503).json({ error: "Your wishlist is temporarily unavailable." });
    }
  };
}

const getWishlist = wishlistAction(async (_req, user) => ({ wishlist: await readWishlist(user) || { items: [] } }));

const addToWishlist = wishlistAction(async (req, user) => {
  const { product } = req.body || {};
  if (!validId(product) || !await Product.exists({ _id: product, status: productStatus, isActive: { $ne: false } })) {
    throw new CheckoutError("Product not found.", 404);
  }
  await mongoose.connection.transaction(async (session) => {
    const wishlist = await findOrStartList(Wishlist, user, session);
    if (wishlist.items.some(item => String(item.product) === product)) return;
    wishlist.items.push({ product });
    await wishlist.save({ session });
  });
  return { wishlist: await readWishlist(user) };
});

const deleteWishlist = wishlistAction(async (_req, user) => ({
  wishlistItem: await Wishlist.findOneAndDelete({ user }),
}));

const deleteOneProductFromWishlist = wishlistAction(async (req, user) => {
  const { productId } = req.params;
  if (!validId(productId)) throw new CheckoutError("Product not found.", 404);
  await Wishlist.updateOne({ user }, { $pull: { items: { product: productId } } });
  return { productId };
});

module.exports = { getWishlist, addToWishlist, deleteWishlist, deleteOneProductFromWishlist };
