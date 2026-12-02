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

const app = express();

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
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
  optionSuccessStatus: 200,
};

app.use(cors(corsOptions));

// Handling preflight requests manually
app.use((req, res, next) => {
  if (req.method === "OPTIONS") {
    res.header("Access-Control-Allow-Origin", req.headers.origin);
    res.header("Access-Control-Allow-Methods", "POST, GET, OPTIONS, PUT, DELETE");
    res.header("Access-Control-Allow-Headers", "Content-Type, Origin, Authorization");
    // Allow cookies to be sent in preflight responses
    res.header("Access-Control-Allow-Credentials", "true");
    return res.status(200).json({});
  }
  next();
});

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
