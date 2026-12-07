const express = require("express");
const upload = require("../middleware/upload");
const { getShipmentStatus } = require("../controllers/public/shipmentController");

const {
  getUserDataFirst,
  logoutUser,
  editUser,
  changePassword,
  requestEmailChange,
  confirmEmailChange,
} = require("../controllers/userController");
const {
  getProducts,
  getProduct,
  getAvailableQuantity,
} = require("../controllers/user/productController");
const {
  getOrders,
  getOrder,
  cancelOrder,
  requestReturn,
  generateOrderInvoice,
  orderCount,
} = require("../controllers/user/orderController");

const {
  getCart,
  addToCart,
  deleteCart,
  deleteOneProduct,
  incrementQuantity,
  decrementQuantity,
} = require("../controllers/user/cartController");
const {
  getAddress,
  createAddress,
  deleteAddress,
  getAddresses,
  updateAddress,
} = require("../controllers/user/addressController");

const {
  getKey,
} = require("../controllers/user/paymentController");
const { createCheckoutPayment, confirmCheckoutPayment, walletCheckout } = require("../controllers/public/checkoutPaymentController");

const {
  getWallet,
  getWalletTotal,
} = require("../controllers/user/walletController");

const {
  addToWishlist,
  deleteOneProductFromWishlist,
  deleteWishlist,
  getWishlist,
} = require("../controllers/user/wishlistController");

const {
  getCoupons,
  applyCoupon,
  removeCoupon,
  getFirstOrderCoupon,
  checkCoupon,
  getProductCoupons,
} = require("../controllers/user/couponController");

const {
  createNewReview,
  readProductReviews,
  readProductReview,
  deleteReview,
  editReview,
  readOrderReview,
} = require("../controllers/user/reviewController");
const { getCategories } = require("../controllers/user/categoryController");

const router = express.Router();
const { requireAuth, optionalAuth } = require("../middleware/requireAuth");
const { publicCache } = require("../middleware/publicCache");
const { otpSendLimiter, otpSendPerEmailLimiter, otpVerifyLimiter } = require("../middleware/rateLimits");
const { mergeShoppingLists } = require("../controllers/user/shoppingListsController");
const { getCheckoutQuote } = require("../controllers/public/checkoutQuoteController");
const { saveCartReminder, cancelCartReminder, recoverCart } = require("../controllers/public/cartRecoveryController");
const { getRewards, redeemRewards } = require("../controllers/user/rewardController");
router.post("/checkout/quote", requireAuth, getCheckoutQuote);
router.post("/checkout/recovery", requireAuth, saveCartReminder);
router.post("/checkout/recovery/cancel", requireAuth, cancelCartReminder);
router.post("/checkout/recovery/load", requireAuth, recoverCart);
router.get("/rewards", requireAuth, getRewards);
router.post("/rewards/redeem", requireAuth, redeemRewards);

// To get user data on initial page load.
router.get("/", requireAuth, getUserDataFirst);

// Logout
router.get("/logout", logoutUser);

// Edit User profile (auth runs before the upload so anonymous or blocked
// users can't push files through the upload pipeline).
router.post("/edit-profile", requireAuth, upload.single("profileImgURL"), editUser);

// Change User Password
router.post("/change-password", requireAuth, changePassword);
router.post("/email-change/request", requireAuth, otpSendLimiter, otpSendPerEmailLimiter, requestEmailChange);
router.post("/email-change/confirm", requireAuth, otpVerifyLimiter, confirmEmailChange);

// Products
router.get("/products", publicCache(), getProducts);
router.get("/product/:id", publicCache(), getProduct);
router.get("/product-quantity/:id", getAvailableQuantity);

// Order
router.post("/order", requireAuth, walletCheckout);
router.get("/orders", requireAuth, getOrders);
router.get("/order/:id", requireAuth, getOrder);
router.post("/cancel-order/:id", requireAuth, cancelOrder);
router.post("/request-return/:id", requireAuth, requestReturn);
router.get("/order/:id/shipment", requireAuth, getShipmentStatus);
router.get("/order-invoice/:id", requireAuth, generateOrderInvoice);
router.get("/order-count/", requireAuth, orderCount);
router.post("/buy-now/:id", requireAuth, walletCheckout);

// Cart
router.post("/shopping-lists/merge", requireAuth, mergeShoppingLists);
router.get("/cart", requireAuth, getCart);
router.post("/cart", requireAuth, addToCart);
router.delete("/cart/:id", requireAuth, deleteCart);
router.delete("/cart/:cartId/item/:productId", requireAuth, deleteOneProduct);
router.patch(
  "/cart-increment-quantity/:cartId/item/:productId",
  requireAuth,
  incrementQuantity
);
router.patch(
  "/cart-decrement-quantity/:cartId/item/:productId",
  requireAuth,
  decrementQuantity
);

// Address
router.get("/address", requireAuth, getAddresses);
router.get("/address/:id", requireAuth, getAddress);
router.post("/address", requireAuth, createAddress);
router.delete("/address/:id", requireAuth, deleteAddress);
router.patch("/address/:id", requireAuth, updateAddress);

// RazerPay Payment
router.post("/razor-order", requireAuth, createCheckoutPayment);
router.post("/razor-verify", requireAuth, confirmCheckoutPayment);
router.get("/razor-key", getKey);

// Wallet
router.get("/wallet", requireAuth, getWallet);
router.get("/wallet-total", requireAuth, getWalletTotal);

// Wishlist
router.get("/wishlist", requireAuth, getWishlist);
router.post("/wishlist", requireAuth, addToWishlist);
router.delete("/wishlist-clear/", requireAuth, deleteWishlist);
router.delete("/wishlist-delete-item/:productId", requireAuth, deleteOneProductFromWishlist);

// Coupon
router.get("/coupons", getCoupons);
router.get("/product-coupons/:productId", getProductCoupons);
router.post("/coupon-apply", requireAuth, applyCoupon);
// Changes the cart, so it is POST (a GET could be triggered by a link or image).
router.post("/coupon-remove", requireAuth, removeCoupon);
router.get("/first-order-coupon", optionalAuth, getFirstOrderCoupon);
router.post("/coupon-check", requireAuth, checkCoupon);
// Reviews
router.get("/reviews/:id", readProductReviews);
router.get("/review/:id", requireAuth, readProductReview);
router.post("/review/:id", (req, res, next) => {
  if (req.cookies?.user_token || req.headers.authorization) return requireAuth(req, res, next);
  return next();
}, upload.review, createNewReview);
router.delete("/review/:id", requireAuth, deleteReview);
router.patch("/review/:id", requireAuth, editReview);
// Review on order details page
router.get("/order-review/:id", requireAuth, readOrderReview);

// Category
router.get("/categories", getCategories);

module.exports = router;
