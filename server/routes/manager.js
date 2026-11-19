const express = require("express");
const upload = require("../middleware/upload");
const { requireManagerAuth } = require("../middleware/requireAuth");

const router = express.Router();
router.use(requireManagerAuth);

const managerController = require("../controllers/manager/managerController");

const {
    getManagerOrders,
    getManagerOrder,
  } = require("../controllers/admin/orderController");

router.get("/notify/:productid/:name/:value", managerController.addEnquiry);
router.get("/product/:id", managerController.getProduct);
router.get("/enquiry/:id", managerController.getEnquiry);
router.patch("/product/:id", managerController.updateProduct);
router.delete("/enquiry/:id", managerController.deleteEnquiry);
router.get("/notifiers", managerController.getNotifiers);
router.get("/products", managerController.getProducts);


router.get("/orders/a/:id", getManagerOrders);
router.get("/order/:id", getManagerOrder);

module.exports = router;
