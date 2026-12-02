const User = require("../model/userModel");
const jwt = require("jsonwebtoken");
const validator = require("validator");
const { normalizeEmail } = require("../util/normalizeEmail");
const crypto = require("crypto");
const OTP = require("../model/otpModel");
const { sendOTPMail } = require("../util/mailFunction");

const createToken = (_id) => {
  return jwt.sign({ _id }, process.env.SECRET, { expiresIn: "1d" });
};

const isProd = process.env.NODE_ENV === "production";

// NOTE:
// - Browsers reject `SameSite=None` cookies unless `Secure` is also true.
// - In local HTTP development, we must use SameSite=Lax (or Strict) with Secure=false.
const cookieConfig = {
  sameSite: isProd ? "none" : "lax",
  secure: isProd,
  httpOnly: true,
  path: "/",
  maxAge: 1000 * 60 * 60 * 24,
};

// requireAuth has already rejected missing/expired tokens and blocked users.
const getUserDataFirst = async (req, res) => {
  try {
    const user = await User.findOne({ _id: req.user._id }, { password: 0 });

    if (!user) {
      throw Error("Cannot find user");
    }

    res.status(200).json(user);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const signupManager = async (req, res) => {
  try {
    let userCredentials = req.body;

    const profileImgURL = req?.file?.filename;

    if (profileImgURL) {
      userCredentials = { ...userCredentials, profileImgURL: profileImgURL };
    }

  // create a super-admin (previously called 'manager')
  const user = await User.managersignup(userCredentials, "superAdmin", true);

    const token = createToken(user._id);
    res.cookie("user_token", token, cookieConfig);

    res.status(200).json(user);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const signUpUser = async (req, res) => {
  try {
    let userCredentials = req.body;

    const profileImgURL = req?.file?.filename;

    if (profileImgURL) {
      userCredentials = { ...userCredentials, profileImgURL: profileImgURL };
    }

    const { resolveReferral } = require("../util/storeRewards");
    const referredBy = await resolveReferral(req.body.referralCode);
    // isEmailVerified is false: signup does not prove the person owns the
    // address. It becomes true once they complete a password reset OTP or sign
    // in with Google for this email (see controllers/auth/google.js).
    const user = await User.signup(userCredentials, "user", false, referredBy);

    const token = createToken(user._id);
    res.cookie("user_token", token, cookieConfig);

    const result = user.toObject();
    delete result.referredBy;
    res.status(200).json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const loginUser = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.login(email, password);

    if (user.isFirstLogin) {
      await User.findByIdAndUpdate(user._id, { $set: { isFirstLogin: false } });
      user.isFirstLogin = false;
    }

    const token = createToken(user._id);

    res.cookie("user_token", token, cookieConfig);

    res.status(200).json(user);
  } catch (error) {
    res.status(401).json({ error: error.message });
  }
};

const logoutUser = async (req, res) => {
  try {
    // Clear using the same cookie settings (secure/sameSite must match how it was set)
    res.clearCookie("user_token", {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
    });

    res.status(200).json({ msg: "Logged out Successfully" });
  } catch (err) {
    console.error("Error during logout clearing cookie:", err);
    // still respond success to client but log server-side
    res.status(200).json({ msg: "Logged out (error during clear)" });
  }
};

const editUser = async (req, res) => {
  try {
    const _id = req.user._id;

    let formData = Object.fromEntries(
      // The email address is not editable here: it changes only through the
      // verified flow in requestEmailChange / confirmEmailChange below.
      ["firstName", "lastName", "phoneNumber", "dateOfBirth"]
        .filter(key => typeof req.body[key] === "string")
        .map(key => [key, req.body[key].trim()])
    );

    const profileImgURL = req?.file?.filename;

    if (profileImgURL) {
      formData = { ...formData, profileImgURL: profileImgURL };
    }

    const updatedUser = await User.findOneAndUpdate(
      { _id },
      { $set: { ...formData } },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      throw Error("No such User");
    }

    const user = await User.findOne({ _id }, { password: 0 });

    res.status(200).json(user);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const changePassword = async (req, res) => {
  try {
    const _id = req.user._id;

    const { currentPassword, password, passwordAgain } = req.body;

    const user = await User.changePassword(
      _id,
      currentPassword,
      password,
      passwordAgain
    );

    // Changing the password signs out every other session (requireAuth
    // rejects tokens issued before passwordChangedAt); give this browser a
    // fresh token so the user who made the change stays signed in.
    res.cookie("user_token", createToken(_id), cookieConfig);

    return res.status(200).json({ user, success: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const MAX_EMAIL_CHANGE_ATTEMPTS = 5;

// Step 1 of an email change: send a code to the new address.
const requestEmailChange = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!email || !validator.isEmail(email)) {
      throw Error("Enter a valid email address");
    }
    if (email === normalizeEmail(req.user.email)) {
      throw Error("This is already your email address");
    }
    const taken = await User.findByEmail(email, { _id: 1 });
    if (taken) {
      throw Error("Email already in use");
    }

    await OTP.deleteMany({ email });
    const otp = crypto.randomInt(100000, 1000000);
    await OTP.create({ email, otp, userId: req.user._id });

    try {
      await sendOTPMail(email, otp, "email-change");
    } catch (mailError) {
      console.error("Email change code could not be sent:", mailError.message);
      await OTP.deleteMany({ email, userId: req.user._id });
      throw Error("We couldn't send the code. Please try again later");
    }

    res.status(200).json({ success: true, message: "Code sent to your new email" });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Step 2: confirm the code and switch the account to the new address.
const confirmEmailChange = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = Number(req.body?.otp);
    if (!email || !Number.isInteger(otp)) {
      throw Error("Enter the code sent to your new email");
    }

    const record = await OTP.findOne({ email, userId: req.user._id });
    if (!record) {
      throw Error("Code expired. Please request a new one");
    }
    if (record.otp !== otp) {
      const attempts = (record.attempts || 0) + 1;
      if (attempts >= MAX_EMAIL_CHANGE_ATTEMPTS) {
        await OTP.deleteOne({ _id: record._id });
        throw Error("Too many wrong attempts. Please request a new code");
      }
      await OTP.updateOne({ _id: record._id }, { $set: { attempts } });
      throw Error("Wrong code. Please check again");
    }

    const consumed = await OTP.findOneAndDelete({ _id: record._id });
    if (!consumed) {
      throw Error("Code expired. Please request a new one");
    }

    const taken = await User.findByEmail(email, { _id: 1 });
    if (taken && String(taken._id) !== String(req.user._id)) {
      throw Error("Email already in use");
    }

    const user = await User.findOneAndUpdate(
      { _id: req.user._id },
      { $set: { email, isEmailVerified: true } },
      { new: true, runValidators: true, projection: { password: 0 } }
    );
    if (!user) {
      throw Error("No such User");
    }

    res.status(200).json({ success: true, user });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({ error: "Email already in use" });
    }
    res.status(400).json({ error: error.message });
  }
};

module.exports = {
  requestEmailChange,
  confirmEmailChange,
  getUserDataFirst,
  signUpUser,
  signupManager,
  loginUser,
  logoutUser,
  editUser,
  changePassword,
};
