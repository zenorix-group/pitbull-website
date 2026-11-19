const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../model/userModel");

const getToken = (req) => {
  const bearer = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  return req.cookies?.user_token || bearer || null;
};

const authenticate = (allowedRoles) => async (req, res, next) => {
  try {
    const token = getToken(req);
    if (!token) return res.status(401).json({ error: "Authentication required" });
    if (!process.env.SECRET) {
      return res.status(503).json({ error: "Authentication is not configured" });
    }

    const payload = jwt.verify(token, process.env.SECRET);
    if (!mongoose.Types.ObjectId.isValid(payload?._id)) {
      return res.status(401).json({ error: "Invalid authentication token" });
    }

    const user = await User.findById(payload._id).select("-password");
    if (!user || !user.isActive) {
      return res.status(403).json({ error: "This account is unavailable" });
    }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      return res.status(403).json({ error: "You do not have access to this area" });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ error: "Authentication failed" });
  }
};

const requireAuth = authenticate();
const requireAdminAuth = authenticate(["admin", "superAdmin"]);
const requireSuperAdminAuth = authenticate(["superAdmin"]);
const requireManagerAuth = authenticate(["manager", "superAdmin"]);

module.exports = {
  requireAuth,
  requireAdminAuth,
  requireSuperAdminAuth,
  requireManagerAuth,
};
