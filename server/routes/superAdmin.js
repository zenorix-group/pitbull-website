const express = require("express");

const {
  addAdmin,
  blockOrUnBlock,
  deleteAdmin,
  getAdmin,
  getAdmins,
  updateAdmin,
} = require("../controllers/admin/adminController");

const router = express.Router();
const { requireSuperAdminAuth } = require("../middleware/requireAuth");

router.use(requireSuperAdminAuth);

// Address
router.get("/admins", getAdmins);
router.get("/admin/:id", getAdmin);
router.delete("/admin/:id", deleteAdmin);
router.patch("/admin/:id", updateAdmin);
router.post("/admin", addAdmin);
router.patch("/admin-block-unblock/:id", blockOrUnBlock);

module.exports = router;
