const { OAuth2Client } = require("google-auth-library");
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const User = require("../../model/userModel");
const jwt = require("jsonwebtoken");
const { resolveReferral } = require("../../util/storeRewards");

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
    const { name, email, picture, email_verified } = ticket.getPayload();
    if (!email || !email_verified) return res.status(401).json({ error: "Google email verification is required." });

    let user = await User.findOne({ email }, { password: 0 });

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
    } else if (user.isFirstLogin) {
      await User.findByIdAndUpdate(user._id, { $set: { isFirstLogin: false } });
      user.isFirstLogin = false;
    }

    const user_token = createToken(user._id);

    res.cookie("user_token", user_token, cookieConfig);

    const result = user.toObject();
    delete result.referredBy;
    return res.status(200).json(result);
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ error: error.message });
    return res.status(401).json({ error: "Google sign-in could not be verified." });
  }
};

module.exports = {
  loginUsingGoogle,
};
