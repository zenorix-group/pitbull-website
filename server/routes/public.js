const { optionalAuth } = require("../middleware/requireAuth");
const express = require("express");
const { getBanners, getActiveHomeBanner, getAllHomeBanners } = require("../controllers/global/bannerController");
const { shareProduct } = require("../controllers/public/productShareController");
const { getProductDiscovery } = require("../controllers/public/productDiscoveryController");
const { getCatalog } = require("../controllers/public/catalogController");
const { getProductSlug } = require("../controllers/public/slugController");

const { getPublicFaqs } = require("../controllers/global/faqController");
const { getPublicSetting } = require("../controllers/global/settingController");
const { getCategories } = require("../controllers/global/collectionController");
const { getIphone } = require("../controllers/global/iPhoneController");
const { getActiveAnnouncements, getMarqueeAnnouncements } = require("../controllers/admin/announcementController");
const { getKey } = require("../controllers/user/paymentController");
const { placeOrder, confirmCheckoutPayment, razorpayWebhook, retiredCheckout } = require("../controllers/public/checkoutPaymentController");
const { getPublicOrder } = require("../controllers/public/orderController");
const { getGuestShipmentStatus } = require("../controllers/public/shipmentController");
const { createStoreEnquiry } = require("../controllers/public/storeEnquiryController");
const { receiveEnquiryAttachment } = require("../middleware/privateEnquiryUpload");
const { getActivePromotions } = require("../controllers/public/promotionController");
const { getStorefrontReviews } = require("../controllers/public/storefrontReviewController");
const { getMarkets, getCheckoutQuote } = require("../controllers/public/checkoutQuoteController");
const {
  getRecoveryAvailability, saveCartReminder, cancelCartReminder, recoverCart, unsubscribe,
} = require("../controllers/public/cartRecoveryController");

const { orderTrackingLimiter, orderPlacingLimiter } = require("../middleware/rateLimits");
const { publicCache } = require("../middleware/publicCache");

// Public, non-personal reads the CDN may cache briefly (see middleware/publicCache.js).
const cached = publicCache();

const router = express.Router();

router.get("/banners", cached, getBanners);
router.get("/home-banner", cached, getActiveHomeBanner);
router.get("/home-banners", cached, getAllHomeBanners);

router.get("/collections", cached, getCategories);
router.get("/catalog", cached, getCatalog);
router.get("/product-slug/:key", cached, getProductSlug);
router.post("/product-discovery", getProductDiscovery);

router.get("/new-iphone", cached, getIphone);

router.get('/faqs', cached, getPublicFaqs);
router.get('/promotions', cached, getActivePromotions);
router.get('/reviews', cached, getStorefrontReviews);
router.get("/markets", cached, getMarkets);
router.post("/checkout/quote", getCheckoutQuote);
router.get("/checkout/recovery", getRecoveryAvailability);
router.post("/checkout/recovery", saveCartReminder);
router.post("/checkout/recovery/cancel", cancelCartReminder);
router.post("/checkout/recovery/load", recoverCart);
router.post("/checkout/recovery/unsubscribe", unsubscribe);

// Public announcements. The marquee route must be registered before
// /setting/:key, otherwise "/setting/marquee" is captured by getPublicSetting.
router.get('/announcements', cached, getActiveAnnouncements);
router.get('/setting/marquee', cached, getMarqueeAnnouncements);

// Public site settings (allow-listed keys only; see getPublicSetting)
router.get('/setting/:key', cached, getPublicSetting);

// Customer and business enquiries from the PITBULL contact page.
router.post("/enquiries", receiveEnquiryAttachment, createStoreEnquiry);

// Guest checkout
router.post('/guest-order', retiredCheckout);
router.post('/guest-razor-verify', confirmCheckoutPayment);

// Order tracking
router.post("/order/:id", orderTrackingLimiter, getPublicOrder);
router.post("/order/:id/shipment", orderTrackingLimiter, getGuestShipmentStatus);

// Razorpay (available to guests too)
router.post('/razor-order', retiredCheckout);
// Guests can order; a signed-in customer's order is also saved to their account.
router.post('/place-order', orderPlacingLimiter, optionalAuth, placeOrder);
router.get('/razor-key', getKey);

// Razorpay Webhook
router.post('/webhook/razorpay', razorpayWebhook);

router.get('/share/product/:id', shareProduct);

module.exports = router;
