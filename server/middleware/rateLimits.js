const { rateLimit } = require("express-rate-limit");
const { normalizeEmail } = require("../util/normalizeEmail");

// Limits are counted per client IP (app.js sets `trust proxy` so req.ip is the
// visitor's address on Vercel, not the proxy's). Counters live in memory, so
// on serverless each running instance keeps its own count; these limits slow
// down guessing and email flooding rather than being exact quotas.
const MINUTE = 60 * 1000;

const createLimiter = ({ windowMs, limit, message, ...rest }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res, _next, options) =>
      res.status(options.statusCode).json({ error: message }),
    ...rest,
  });

// Failed logins only: successful sign-ins don't use up the allowance.
const loginLimiter = createLimiter({
  windowMs: 15 * MINUTE,
  limit: 10,
  skipSuccessfulRequests: true,
  message: "Too many sign-in attempts. Please wait 15 minutes and try again.",
});

const signupLimiter = createLimiter({
  windowMs: 60 * MINUTE,
  limit: 10,
  message: "Too many sign-up attempts. Please try again later.",
});

const googleLoginLimiter = createLimiter({
  windowMs: 15 * MINUTE,
  limit: 20,
  message: "Too many sign-in attempts. Please wait a few minutes and try again.",
});

// Requests that send an email (forgot password, resend code), per IP...
const otpSendLimiter = createLimiter({
  windowMs: 15 * MINUTE,
  limit: 5,
  message: "Too many reset code requests. Please wait 15 minutes and try again.",
});

// ...and per target email, so one inbox can't be flooded from many IPs.
const otpSendPerEmailLimiter = createLimiter({
  windowMs: 60 * MINUTE,
  limit: 5,
  message: "Too many reset code requests for this email. Please try again later.",
  keyGenerator: (req) => `email:${normalizeEmail(req.body?.email) || req.ip}`,
});

const otpVerifyLimiter = createLimiter({
  windowMs: 15 * MINUTE,
  limit: 10,
  message: "Too many attempts. Please wait 15 minutes and try again.",
});

// Orders need no payment, so cap how many one visitor can place.
const orderPlacingLimiter = createLimiter({
  windowMs: 60 * MINUTE,
  limit: 10,
  message: "Too many orders from this connection. Please try again later or contact us.",
});

const orderTrackingLimiter = createLimiter({
  windowMs: 15 * MINUTE,
  limit: 30,
  message: "Too many order lookups. Please wait a few minutes and try again.",
});

module.exports = {
  loginLimiter,
  signupLimiter,
  googleLoginLimiter,
  otpSendLimiter,
  otpSendPerEmailLimiter,
  otpVerifyLimiter,
  orderTrackingLimiter,
  orderPlacingLimiter,
};
