const jwt = require("jsonwebtoken");

const DAY = 60 * 60 * 24;
// Customers stay signed in for 30 days from their last visit; staff for one day.
const lifetime = (role) => (role === "user" ? 30 * DAY : DAY);

const isProd = process.env.NODE_ENV === "production";

// Browsers reject `SameSite=None` cookies unless `Secure` is also true, so
// local HTTP development uses SameSite=Lax.
const cookieConfig = {
  sameSite: isProd ? "none" : "lax",
  secure: isProd,
  httpOnly: true,
  path: "/",
};

const setSessionCookie = (res, { _id, role }) => {
  const seconds = lifetime(role);
  const token = jwt.sign({ _id }, process.env.SECRET, { expiresIn: seconds });
  res.cookie("user_token", token, { ...cookieConfig, maxAge: seconds * 1000 });
};

// Re-issues a customer's cookie once a day while they keep using the site.
const renewSessionCookie = (res, user, iat) => {
  if (user.role === "user" && Date.now() / 1000 - iat > DAY) setSessionCookie(res, user);
};

module.exports = { setSessionCookie, renewSessionCookie, cookieConfig };
