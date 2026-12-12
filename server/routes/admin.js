const express = require("express");
const upload = require("../middleware/upload");
const bulkProductUpload = require("../middleware/bulkProductUpload");
const { importProducts, downloadImportTemplate } = require("../controllers/admin/productImportController");

const router = express.Router();
const requirePermission = require("../middleware/requirePermission");
const { requireAdminAuth, requireSuperAdminAuth } = require("../middleware/requireAuth");

// Every admin API requires an authenticated, active staff account.
router.use(requireAdminAuth);

const {
  getProducts,
  getProduct,
  addProduct,
  deleteProduct,
  updateProduct,
  updateProductManager,
} = require("../controllers/admin/productController");
const {
  generateProductCSV,
  generateProductExcel,
} = require("../controllers/admin/productExportController");
const {
  getCustomers,
  getCustomer,
  addCustomer,
  deleteCustomer,
  updateCustomer,
  blockOrUnBlockCustomer,
  getManagers,
} = require("../controllers/admin/customerController");
const {
  getCategories,
  getCategory,
  createCategory,
  deleteCategory,
  updateCategory,
} = require("../controllers/admin/categoryController");
const {
  getOrders,
  getOrder,
  getLatestOrders,
  clearOrder,
  updateOrderStatus,
  generateOrderInvoice,
  getUnreadOrderCount,
  markOrderAsRead,
  createManualOrder,
  getPendingOrders,
  deletePendingOrder,
  confirmPendingOrder,
} = require("../controllers/admin/orderController");
const {
  generateOrderExcel,
  generateOrderPDF,
  generateOrderCSV,
} = require("../controllers/admin/orderExportController");
const {
  getReturnCount,
  getReturnOrders,
  getReturnOrder,
  updateReturnOrderStatus,
} = require("../controllers/admin/returnController");
const {
  getPayments,
  clearPayments,
} = require("../controllers/admin/paymentController");
const { clearWallet } = require("../controllers/admin/walletController");
const {
  getCoupons,
  getCoupon,
  addCoupon,
  editCoupon,
  deleteCoupon,
} = require("../controllers/admin/couponController");
const { generateExcel } = require("../controllers/admin/reportController");
const { getAnalytics } = require("../controllers/admin/analyticsController");
const {
  readRevenueData,
  readUserCount,
  readSalesData,
  readProfitData,
  readMostSoldProducts,
} = require("../controllers/admin/dashController");
const {
  addBanners,
  readBanners,
  deleteBanner,
  updateBannerOrder,
  updateHomeBanner,
  getHomeBanners,
  setActiveHomeBanner,
  deleteHomeBanner,
} = require("../controllers/admin/bannerController");
const { getFaqs, getFaq, addFaq, updateFaq, deleteFaq } = require("../controllers/admin/faqController");
const { getSetting, upsertSetting } = require("../controllers/admin/settingController");
const { getMarketSettings, saveMarketSettings } = require("../controllers/admin/marketController");
const { linkShipment } = require("../controllers/public/shipmentController");
const { rewardSettings } = require("../controllers/admin/rewardController");
const { getRecoverySettings, updateRecoverySettings } = require("../controllers/public/cartRecoveryController");
const {
  getAllAnnouncements,
  getAnnouncementById,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  getMarqueeAnnouncements,
  updateMarqueeAnnouncements
} = require("../controllers/admin/announcementController");
const {
  getStoreEnquiries,
  getAssignableStaff,
  updateStoreEnquiry,
  downloadStoreEnquiryAttachment,
} = require("../controllers/admin/storeEnquiryController");

// Products controller functions mounting them to corresponding route
router.get("/products", requirePermission("products:view"), getProducts);
router.get("/product/:id", requirePermission("products:view"), getProduct);
// Protect product modification routes with granular permissions
router.delete("/product/:id", requirePermission("products:delete"), deleteProduct);
router.patch("/product/:id", requirePermission("products:edit"), upload.any(), updateProduct);
router.patch("/product/manager/:id", requirePermission("products:edit"), upload.any(), updateProductManager);
router.post("/product", requirePermission("products:add"), upload.any(), addProduct);
router.get("/products/import-template", requirePermission("products:add"), downloadImportTemplate);
router.post("/products/import", requirePermission("products:add"), bulkProductUpload, importProducts);

// Product export routes
router.get("/product-generate-csv", requirePermission("products:view"), generateProductCSV);
router.get("/product-generate-excel", requirePermission("products:view"), generateProductExcel);

// Customer controller functions mounting them to corresponding route
router.get("/customers", requirePermission("users:view"), getCustomers);
router.get("/managers", requireSuperAdminAuth, getManagers);
router.get("/customer/:id", requirePermission("users:view"), getCustomer);
router.delete("/customer/:id", requirePermission("users:delete"), deleteCustomer);
router.patch("/customer/:id", requirePermission("users:edit"), updateCustomer);
router.post("/customer", requirePermission("users:add"), upload.any(), addCustomer);
router.patch("/customer-block-unblock/:id", requirePermission("users:edit"), blockOrUnBlockCustomer);

// Category controller functions mounting them to corresponding route
router.get("/categories", requirePermission("categories:view"), getCategories);
router.get("/category/:id", requirePermission("categories:view"), getCategory);
router.delete("/category/:id", requirePermission("categories:delete"), deleteCategory);
router.patch("/category/:id", requirePermission("categories:edit"), upload.categoryImage, updateCategory);
router.post("/category", requirePermission("categories:add"), upload.categoryImage, createCategory);

// Order controller functions mounting them to corresponding route
router.get("/pending-orders", requirePermission("orders:view"), getPendingOrders);
router.delete("/pending-order/:id", requirePermission("orders:edit"), deletePendingOrder);
router.post("/confirm-pending-order/:id", requirePermission("orders:edit"), confirmPendingOrder);
router.get("/unread-orders-count", requirePermission("orders:view"), getUnreadOrderCount);
router.patch("/order-mark-read/:id", requirePermission("orders:edit"), markOrderAsRead);
router.get("/orders", requirePermission("orders:view"), getOrders);
router.get("/latest-orders", requirePermission("orders:view"), getLatestOrders);
router.delete("/clear-orders", requireSuperAdminAuth, clearOrder);
router.get("/order/:id", requirePermission("orders:view"), getOrder);
router.patch("/order/:id/shipment", requirePermission("orders:edit"), linkShipment);
router.patch("/order-status/:id", requirePermission("orders:edit"), updateOrderStatus);
router.get("/order-generate-excel", requirePermission("orders:view"), generateOrderExcel);
router.get("/order-generate-pdf", requirePermission("orders:view"), generateOrderPDF);
router.get("/order-generate-csv", requirePermission("orders:view"), generateOrderCSV);
router.get("/order-invoice/:id", requirePermission("orders:view"), generateOrderInvoice);
router.post("/order/manual", requirePermission("orders:edit"), createManualOrder);

// Return Order controller functions mounting them to corresponding route
router.get("/return-orders-count", requirePermission("orders:view"), getReturnCount);
router.get("/return-orders", requirePermission("orders:view"), getReturnOrders);
router.get("/return-order/:id", requirePermission("orders:view"), getReturnOrder);
router.patch("/return-order-status/:id", requirePermission("orders:edit"), updateReturnOrderStatus);

// Payment controller function importing mounting
router.get("/payments", requirePermission("payments:view"), getPayments);
router.delete("/clear-payments", requireSuperAdminAuth, clearPayments);

// Clear Wallet for testing purpose
router.delete("/clear-wallet", requireSuperAdminAuth, clearWallet);

// Coupon Controller functions mounting
router.get("/coupons", requirePermission("coupons:view"), getCoupons);
router.get("/coupon/:id", requirePermission("coupons:view"), getCoupon);
router.delete("/coupon/:id", requirePermission("coupons:delete"), deleteCoupon);
router.patch("/coupon/:id", requirePermission("coupons:edit"), editCoupon);
router.post("/coupon", requirePermission("coupons:add"), addCoupon);

// Generate Orders Excel
router.get("/generateReport", requirePermission("dashboard:view"), generateExcel);

// Admin Dashboard data | Chart data
router.get("/revenue-report", requirePermission("dashboard:view"), readRevenueData);
router.get("/sales-report", requirePermission("dashboard:view"), readSalesData);
router.get("/profit-report", requirePermission("dashboard:view"), readProfitData);
router.get("/user-count", requirePermission("dashboard:view"), readUserCount);
router.get("/most-sold-product", requirePermission("dashboard:view"), readMostSoldProducts);
for (const report of ["sales", "customers", "inventory"]) {
  router.get(`/reports/${report}`, requirePermission("reports:view"), getAnalytics(report));
}

// Banner Controllers
router.post("/banners", requirePermission("banners:add"), upload.any(), addBanners);
router.get("/banners", requirePermission("banners:view"), readBanners);
router.patch("/banners/", requirePermission("banners:edit"), updateBannerOrder);
router.delete("/banner/:id", requirePermission("banners:delete"), deleteBanner);

// Home Banner Controllers
router.get("/home-banners", requirePermission("banners:view"), getHomeBanners);
router.put("/home-banners/:bannerNumber", requirePermission("banners:edit"), upload.any(), updateHomeBanner);
router.patch("/home-banners/:bannerNumber/activate", requirePermission("banners:edit"), setActiveHomeBanner);
router.delete("/home-banners/:bannerNumber", requirePermission("banners:delete"), deleteHomeBanner);

// FAQ Controllers
router.get('/faqs', requirePermission("faqs:view"), getFaqs);
router.get('/faq/:id', requirePermission("faqs:view"), getFaq);
router.post('/faq', requirePermission("faqs:add"), addFaq);
router.patch('/faq/:id', requirePermission("faqs:edit"), updateFaq);
router.delete('/faq/:id', requirePermission("faqs:delete"), deleteFaq);

// Marquee compatibility routes (for backward compatibility)
// These must be registered before the generic `/setting/:key` routes so
// requests to `/setting/marquee` are handled by the marquee handlers.
router.get('/setting/marquee', requirePermission("announcements:view"), getMarqueeAnnouncements);
router.put('/setting/marquee', requirePermission("announcements:edit"), updateMarqueeAnnouncements);

// Site settings (keyed)
router.get("/markets", requireSuperAdminAuth, getMarketSettings);
router.put("/markets", requireSuperAdminAuth, saveMarketSettings);
router.get("/rewards", requireSuperAdminAuth, rewardSettings);
router.put("/rewards", requireSuperAdminAuth, rewardSettings);
router.get("/cart-recovery", requireSuperAdminAuth, getRecoverySettings);
router.put("/cart-recovery", requireSuperAdminAuth, updateRecoverySettings);
router.get('/setting/:key', requireSuperAdminAuth, getSetting);
router.put('/setting/:key', requireSuperAdminAuth, upload.any(), upsertSetting);

// Announcement Controllers
router.get("/store-enquiries", requirePermission("enquiries:view"), getStoreEnquiries);
router.get("/store-enquiries/staff", requirePermission("enquiries:view"), getAssignableStaff);
router.patch("/store-enquiry/:id", requirePermission("enquiries:edit"), updateStoreEnquiry);
router.get("/store-enquiry/:id/attachment", requirePermission("enquiries:view"), downloadStoreEnquiryAttachment);

router.get('/announcements', requirePermission("announcements:view"), getAllAnnouncements);
router.get('/announcements/:id', requirePermission("announcements:view"), getAnnouncementById);
router.post('/announcements', requirePermission("announcements:add"), createAnnouncement);
router.patch('/announcements/:id', requirePermission("announcements:edit"), updateAnnouncement);
router.delete('/announcements/:id', requirePermission("announcements:delete"), deleteAnnouncement);

// Marquee compatibility routes (for backward compatibility)
router.get('/setting/marquee', requirePermission("announcements:view"), getMarqueeAnnouncements);
router.put('/setting/marquee', requirePermission("announcements:edit"), updateMarqueeAnnouncements);
module.exports = router;
