const express = require("express");
const { getBanners, getActiveHomeBanner, getAllHomeBanners } = require("../controllers/global/bannerController");
const { shareProduct } = require("../controllers/public/productShareController");
const { getProductDiscovery } = require("../controllers/public/productDiscoveryController");
const { getCatalog } = require("../controllers/public/catalogController");

const { getPublicFaqs } = require("../controllers/global/faqController");
const { getPublicSetting } = require("../controllers/global/settingController");
const { getCategories } = require("../controllers/global/collectionController");
const { getIphone } = require("../controllers/global/iPhoneController");
const { getActiveAnnouncements, getMarqueeAnnouncements } = require("../controllers/admin/announcementController");
const { getKey } = require("../controllers/user/paymentController");
const { createCheckoutPayment, confirmCheckoutPayment, razorpayWebhook, retiredCheckout } = require("../controllers/public/checkoutPaymentController");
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

const { orderTrackingLimiter } = require("../middleware/rateLimits");

const router = express.Router();

router.get("/banners", getBanners);
router.get("/home-banner", getActiveHomeBanner);
router.get("/home-banners", getAllHomeBanners);

router.get("/collections", getCategories);
router.get("/catalog", getCatalog);
router.post("/product-discovery", getProductDiscovery);

router.get("/new-iphone", getIphone);

router.get('/faqs', getPublicFaqs);
router.get('/promotions', getActivePromotions);
router.get('/reviews', getStorefrontReviews);
router.get("/markets", getMarkets);
router.post("/checkout/quote", getCheckoutQuote);
router.get("/checkout/recovery", getRecoveryAvailability);
router.post("/checkout/recovery", saveCartReminder);
router.post("/checkout/recovery/cancel", cancelCartReminder);
router.post("/checkout/recovery/load", recoverCart);
router.post("/checkout/recovery/unsubscribe", unsubscribe);

// Public announcements. The marquee route must be registered before
// /setting/:key, otherwise "/setting/marquee" is captured by getPublicSetting.
router.get('/announcements', getActiveAnnouncements);
router.get('/setting/marquee', getMarqueeAnnouncements);

// Public site settings (allow-listed keys only; see getPublicSetting)
router.get('/setting/:key', getPublicSetting);

// Customer and business enquiries from the PITBULL contact page.
router.post("/enquiries", receiveEnquiryAttachment, createStoreEnquiry);

// Guest checkout
router.post('/guest-order', retiredCheckout);
router.post('/guest-razor-verify', confirmCheckoutPayment);

// Order tracking
router.post("/order/:id", orderTrackingLimiter, getPublicOrder);
router.post("/order/:id/shipment", orderTrackingLimiter, getGuestShipmentStatus);

// Razorpay (available to guests too)
router.post('/razor-order', createCheckoutPayment);
router.get('/razor-key', getKey);

// Razorpay Webhook
router.post('/webhook/razorpay', razorpayWebhook);

router.get('/share/product/:id', shareProduct);

module.exports = router;
