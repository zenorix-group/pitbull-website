const express = require("express");
const upload = require("../middleware/upload");
const { loginUsingGoogle } = require("../controllers/auth/google");
const { signupManager,signUpUser, loginUser } = require("../controllers/userController");
const otpController = require("../controllers/otpController");
const { requireSuperAdminAuth } = require("../middleware/requireAuth");
const {
  loginLimiter,
  signupLimiter,
  googleLoginLimiter,
  otpSendLimiter,
  otpSendPerEmailLimiter,
  otpVerifyLimiter,
} = require("../middleware/rateLimits");

const router = express.Router();

// Auth
// Staff creation is restricted to an existing super administrator.
router.post("/manager-signup", requireSuperAdminAuth, upload.single("profileImgURL"), signupManager);
// Rate limiters run before body-heavy middleware (uploads) and controllers.
router.post("/signup", signupLimiter, upload.single("profileImgURL"), signUpUser);
router.post("/login", loginLimiter, loginUser);
router.post("/google", googleLoginLimiter, loginUsingGoogle);

// Password reset / OTP routes
router.post("/forget-password", otpSendLimiter, otpSendPerEmailLimiter, otpController.forgotPassword);
router.post("/forget-password-validate-otp", otpVerifyLimiter, otpController.validateForgotOTP);
router.post("/set-new-password", otpVerifyLimiter, otpController.newPassword);
router.post("/resend-otp", otpSendLimiter, otpSendPerEmailLimiter, otpController.resentOTP);


module.exports = router;
