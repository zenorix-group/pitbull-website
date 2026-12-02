const { OAuth2Client } = require("google-auth-library");
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const User = require("../../model/userModel");
const jwt = require("jsonwebtoken");
const { resolveReferral } = require("../../util/storeRewards");
const { normalizeEmail } = require("../../util/normalizeEmail");

const createToken = (_id) => {
  return jwt.sign({ _id }, process.env.SECRET, { expiresIn: "1d" });
};

const isProd = process.env.NODE_ENV === "production";
const cookieConfig = {
  sameSite: isProd ? "none" : "lax",
  secure: isProd,
  httpOnly: true,
  path: "/",
  maxAge: 1000 * 60 * 60 * 24,
};

const loginUsingGoogle = async (req, res) => {
  const { token, referralCode } = req.body;
  try {
    if (!process.env.GOOGLE_CLIENT_ID || typeof token !== "string") return res.status(400).json({ error: "Google sign-in is unavailable." });
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const { name, picture, email_verified } = ticket.getPayload();
    const email = normalizeEmail(ticket.getPayload().email);
    if (!email || !email_verified) return res.status(401).json({ error: "Google email verification is required." });

    let user = await User.findByEmail(email);

    if (!user) {
      const referredBy = await resolveReferral(referralCode);
      user = await User.create({
        email,
        profileImageURL: picture,
        firstName: name,
        isActive: true,
        role: "user",
        isEmailVerified: true,
        isFirstLogin: false,
        hasPlacedFirstOrder: false,
        firstOrderOfferUsed: false,
        ...(referredBy && { referredBy }),
      });
    } else if (!user.isActive) {
      return res.status(403).json({ error: "This account is unavailable." });
    } else {
      const updates = {};
      const unset = {};
      if (user.isFirstLogin) updates.isFirstLogin = false;

      // Pre-registration takeover guard. Email/password signup does not verify
      // that the person owns the address, so someone could register
      // victim@gmail.com with a password they know and wait for the real owner
      // to sign in with Google. Google has just proven ownership of this email,
      // so if the account was never verified we treat the Google user as the
      // owner: remove the existing password (the squatter can no longer log in
      // with it), sign out every existing session via passwordChangedAt, and
      // mark the email verified. The owner can set a password later through
      // "Forgot password". Accounts whose email was already verified keep
      // their password and are simply linked.
      if (!user.isEmailVerified) {
        updates.isEmailVerified = true;
        if (user.password) {
          unset.password = "";
          updates.passwordChangedAt = new Date();
        }
      }

      if (Object.keys(updates).length || Object.keys(unset).length) {
        await User.updateOne(
          { _id: user._id },
          { ...(Object.keys(updates).length && { $set: updates }), ...(Object.keys(unset).length && { $unset: unset }) }
        );
        Object.assign(user, updates);
      }
    }

    const user_token = createToken(user._id);

    res.cookie("user_token", user_token, cookieConfig);

    const result = user.toObject();
    delete result.referredBy;
    delete result.password;
    return res.status(200).json(result);
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ error: error.message });
    return res.status(401).json({ error: "Google sign-in could not be verified." });
  }
};

module.exports = {
  loginUsingGoogle,
};
