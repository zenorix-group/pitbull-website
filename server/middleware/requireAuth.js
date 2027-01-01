const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../model/userModel");
const { renewSessionCookie } = require("../util/session");

const getToken = (req) => {
  const bearer = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  return req.cookies?.user_token || bearer || null;
};

// Resolves the signed-in user from the request's token. Returns
// { user } on success or { status, error } describing why it failed.
const resolveUser = async (req) => {
  const token = getToken(req);
  if (!token) return { status: 401, error: "Authentication required" };
  if (!process.env.SECRET) {
    return { status: 503, error: "Authentication is not configured" };
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.SECRET);
  } catch {
    return { status: 401, error: "Authentication failed" };
  }
  if (!mongoose.Types.ObjectId.isValid(payload?._id)) {
    return { status: 401, error: "Invalid authentication token" };
  }

  const user = await User.findById(payload._id).select("-password");
  if (!user || !user.isActive) {
    return { status: 403, error: "This account is unavailable" };
  }
  // A password change/reset signs out every session that was started before it.
  if (user.tokenIssuedBeforePasswordChange(payload.iat)) {
    return { status: 401, error: "Your session has expired. Please sign in again" };
  }
  return { user, iat: payload.iat };
};

const authenticate = (allowedRoles) => async (req, res, next) => {
  try {
    const { user, status, error, iat } = await resolveUser(req);
    if (!user) return res.status(status).json({ error });
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      return res.status(403).json({ error: "You do not have access to this area" });
    }

    if (req.cookies?.user_token) renewSessionCookie(res, user, iat);
    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ error: "Authentication failed" });
  }
};

const requireAuth = authenticate();
const requireAdminAuth = authenticate(["admin", "superAdmin"]);
const requireSuperAdminAuth = authenticate(["superAdmin"]);
// There is no "manager" role in the user schema (roles are user, admin and
// superAdmin), so in practice only super admins pass this check. The legacy
// /api/manager routes are therefore super-admin only.
const requireManagerAuth = authenticate(["superAdmin"]);

// For routes that work for guests but personalise for signed-in users: sets
// req.user when a valid, active session is present and otherwise continues as
// a guest (an expired, blocked or signed-out session is treated as a guest).
const optionalAuth = async (req, _res, next) => {
  try {
    const { user } = await resolveUser(req);
    if (user) req.user = user;
  } catch {
    // Treat lookup failures as a guest request.
  }
  return next();
};

module.exports = {
  requireAuth,
  requireAdminAuth,
  requireSuperAdminAuth,
  requireManagerAuth,
  optionalAuth,
};
