require("dotenv").config();

if (process.env.NODE_ENV === "production") {
  const secret = process.env.SECRET?.trim() || "";
  if (Buffer.byteLength(secret, "utf8") < 32 || /^replace[-_ ]/i.test(secret)) {
    throw new Error("Set SECRET to a random value of at least 32 bytes before starting production.");
  }
}
const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const logger = require("morgan");
const mongoose = require("mongoose");
const helmet = require("helmet");
const multer = require("multer");

// Safety net: a promise rejection nobody handled (e.g. a background email that
// failed) is logged instead of crashing the process.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason instanceof Error ? reason.stack || reason.message : reason);
});

const app = express();
app.disable("x-powered-by");

// Behind Vercel's proxy, req.ip must come from X-Forwarded-For so rate limits
// count each visitor separately instead of lumping everyone under the proxy's
// address. TRUST_PROXY overrides this for other hosts (a hop count such as
// "1", "true"/"false", or an Express trust-proxy subnet list).
const trustProxySetting = (process.env.TRUST_PROXY || "").trim();
if (trustProxySetting) {
  app.set(
    "trust proxy",
    /^\d+$/.test(trustProxySetting) ? Number(trustProxySetting)
      : trustProxySetting === "true" ? true
      : trustProxySetting === "false" ? false
      : trustProxySetting
  );
} else if (process.env.VERCEL) {
  app.set("trust proxy", 1);
}

// Security headers. The Content-Security-Policy is off because the same app can
// serve the storefront SPA (SERVE_STOREFRONT), which loads Razorpay, Google
// sign-in and other third-party scripts. Images and uploads must stay loadable
// from the client's domain, and Google/Razorpay popups need opener access.
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    strictTransportSecurity: { maxAge: 15552000, includeSubDomains: false },
  })
);

// Resolves once the first MongoDB connection attempt settles. Serverless cold
// starts would otherwise answer requests before the database is ready.
let dbReady = Promise.resolve();
app.use((_req, _res, next) => {
  dbReady.then(() => next(), () => next());
});

// Mounting necessary middlewares.
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.use(express.json({
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(logger("dev"));

// Setting up CORS
const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  process.env.CLIENT_URL,
  process.env.FRONTEND_URL
].filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    const isLocalDevelopmentOrigin =
      process.env.NODE_ENV !== "production" &&
      /^https?:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin || "");

    if (!origin || allowedOrigins.includes(origin) || isLocalDevelopmentOrigin) {
      callback(null, true);
    } else {
      const error = new Error("Not allowed by CORS");
      error.status = 403;
      error.code = "CORS_REJECTED";
      callback(error);
    }
  },
  credentials: true,
  optionSuccessStatus: 200,
};

// cors() answers preflight (OPTIONS) requests itself for allowed origins and
// rejects others, so no separate OPTIONS handler is needed.
app.use(cors(corsOptions));

// Loading Routes
const userRoutes = require("./routes/user");
const managerRoutes = require("./routes/manager");
const adminRoutes = require("./routes/admin");
const superAdminRoutes = require("./routes/superAdmin");
const publicRoutes = require("./routes/public");
const authRoutes = require("./routes/auth");

// Mounting the routes
app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/manager", managerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/super-admin", superAdminRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/setting", publicRoutes);
// Scheduled jobs (Vercel Cron). Protected by `Authorization: Bearer ${CRON_SECRET}`.
app.use("/api/cron", require("./controllers/cron/cronController").router);

// Public API for accessing images
// Uploaded files are served with headers that stop the browser from running
// them as pages: no MIME sniffing and a sandboxing CSP, so even a file uploaded
// before validation existed (e.g. .html or .svg) can't execute script here.
const uploadedFileHeaders = (res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
};
app.use("/api/img", express.static(__dirname + "/public/products/", { setHeaders: uploadedFileHeaders }));
app.use("/api/off", express.static(__dirname + "/public/official/", { setHeaders: uploadedFileHeaders }));

const PORT = process.env.PORT || 3001;

app.get("/api/health", (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    ok: connected,
    database: connected ? "connected" : "disconnected",
  });
});

if (process.env.SERVE_STOREFRONT === "true") {
  const { createStorefrontRouter } = require("./routes/storefront");
  app.use(createStorefrontRouter());
}

// Final error handler: always JSON, never a stack trace.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err?.code === "CORS_REJECTED") {
    return res.status(403).json({ error: "This origin is not allowed" });
  }
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: "The uploaded file was rejected. Upload images of up to 5 MB." });
  }
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid request body" });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ error: "Request is too large" });
  }
  const status = Number(err?.status || err?.statusCode);
  if (status >= 400 && status < 500) {
    return res.status(status).json({ error: err.expose && err.message ? err.message : "Bad request" });
  }

  console.error(`Unhandled error on ${req.method} ${req.originalUrl.split("?")[0]}:`, err?.stack || err);
  return res.status(500).json({ error: "Something went wrong" });
});

// On Vercel the platform invokes the exported app per request; don't bind a port.
const isServerless = Boolean(process.env.VERCEL);

// Keep HTTP available while the database connects.
const server = isServerless
  ? null
  : app.listen(PORT, "0.0.0.0", () => {
      console.log(`Listening on Port: ${PORT}`);
    });

if (!process.env.MONGO_URI || /<[^>]+>|example\.mongodb\.net/.test(process.env.MONGO_URI)) {
  console.error("MongoDB is not configured. Set a real MONGO_URI in server/.env.");
} else {
  dbReady = mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
      console.log("MongoDB connected");
      require("./util/storeRewards").startRewardSettlement();
      require("./util/cartRecovery").startCartRecovery();
    })
    .catch((error) => console.error("MongoDB Connection Error:", error.message));
}

module.exports = app;
module.exports.app = app;
module.exports.server = server;
