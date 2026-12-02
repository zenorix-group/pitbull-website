const User = require("../model/userModel");
const OTP = require("../model/otpModel");
const validator = require("validator");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const { sendOTPMail, passwordChangedMail } = require("../util/mailFunction");
const { normalizeEmail } = require("../util/normalizeEmail");

const MAX_OTP_ATTEMPTS = 5;
const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");
const generateOTP = () => crypto.randomInt(100000, 1000000);

// Mail failures are logged (without the code) rather than thrown, so the
// response doesn't depend on whether an email exists or the mail server is up.
const sendOTPMailSafely = async (email, otp) => {
  try {
    await sendOTPMail(email, otp);
  } catch (error) {
    console.error("Could not send password reset code:", error?.message || error);
  }
};

// Same response whether or not an account exists for the email, so this form
// can't be used to find out who has an account.
const RESET_CODE_SENT = {
  msg: "If an account exists for this email, a reset code has been sent to it",
  success: true,
};

// Incase the user forget the password can reset after verifying otp
const forgotPassword = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);

    if (!email) {
      throw Error("Provide an Email");
    }

    if (!validator.isEmail(email)) {
      throw Error("Invalid Email");
    }

    const user = await User.findByEmail(email, { _id: 1 });

    if (!user) {
      return res.status(200).json(RESET_CODE_SENT);
    }

    const otpExists = await OTP.findOne({ email });

    if (otpExists) {
      await OTP.findOneAndDelete({ _id: otpExists._id });
    }

    let otp = generateOTP();

    await OTP.create({ email, otp });
    // Awaited (not fire-and-forget) so serverless hosts don't freeze the
    // function before the email goes out.
    await sendOTPMailSafely(email, otp);

    return res.status(200).json(RESET_CODE_SENT);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Validating forgot OTP.
// On success this issues a single-use reset token. Only the holder of that token
// (i.e. whoever received the OTP at the account's email) can set a new password,
// so nobody can change another account's password, including the super admin's.
const validateForgotOTP = async (req, res) => {
  try {
    const { otp } = req.body;
    const email = normalizeEmail(req.body.email);

    if (!email || !otp) {
      throw Error("All fields are required");
    }

    if (!validator.isEmail(email)) {
      throw Error("Invalid Email");
    }

    // OTPs are only ever created for registered emails, so "no OTP" covers
    // unknown emails too without saying which it was.
    const validOTP = await OTP.findOne({ email });

    if (!validOTP || validOTP.resetTokenHash) {
      throw Error("OTP expired. Please request a new one");
    }

    if (Number(otp) !== validOTP.otp) {
      const attempts = (validOTP.attempts || 0) + 1;
      if (attempts >= MAX_OTP_ATTEMPTS) {
        await OTP.deleteOne({ _id: validOTP._id });
        throw Error("Too many wrong attempts. Please request a new OTP");
      }
      await OTP.updateOne({ _id: validOTP._id }, { $set: { attempts } });
      throw Error("Wrong OTP. Please Check again");
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    // Mark the OTP as used and store only the hash of the token. Refreshing
    // createdAt gives the user a fresh 5-minute window to choose a password.
    const issued = await OTP.findOneAndUpdate(
      { _id: validOTP._id, resetTokenHash: null },
      { $set: { resetTokenHash: hashToken(resetToken), createdAt: new Date() } },
      { new: true }
    );

    if (!issued) {
      throw Error("OTP expired. Please request a new one");
    }

    res
      .status(200)
      .json({ success: true, message: "OTP validation Success", resetToken });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Setting up new password (requires the reset token from validateForgotOTP)
const newPassword = async (req, res) => {
  try {
    const { password, passwordAgain, resetToken } = req.body;
    const email = normalizeEmail(req.body.email);

    if (!email || !password || !passwordAgain) {
      throw Error("All fields are required");
    }

    if (!resetToken || typeof resetToken !== "string") {
      return res
        .status(403)
        .json({ error: "Please verify the OTP sent to your email first" });
    }

    if (!validator.isEmail(email)) {
      throw Error("Invalid Email");
    }

    if (!validator.isStrongPassword(password)) {
      throw Error("Password is not Strong enough");
    }

    if (password !== passwordAgain) {
      throw Error("Passwords are not same");
    }

    const otpRecord = await OTP.findOne({
      email,
      resetTokenHash: hashToken(resetToken),
    });

    if (!otpRecord) {
      return res
        .status(403)
        .json({ error: "Reset link is invalid or expired. Please request a new OTP" });
    }

    const oldUserData = await User.findByEmail(email);

    if (!oldUserData) {
      return res
        .status(403)
        .json({ error: "Reset link is invalid or expired. Please request a new OTP" });
    }

    if (oldUserData.password) {
      const match = await bcrypt.compare(password, oldUserData.password);
      if (match) {
        throw Error("Provide new Password");
      }
    }

    // Consume the token atomically so it can only be used once.
    const consumed = await OTP.findOneAndDelete({
      _id: otpRecord._id,
      resetTokenHash: otpRecord.resetTokenHash,
    });

    if (!consumed) {
      return res
        .status(403)
        .json({ error: "Reset link is invalid or expired. Please request a new OTP" });
    }

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);

    const user = await User.findOneAndUpdate(
      { _id: oldUserData._id },
      {
        $set: {
          password: hash,
          // Signs out every existing session for this account.
          passwordChangedAt: new Date(),
          // Completing the emailed OTP proves the user owns this address.
          isEmailVerified: true,
        },
      }
    );

    if (user) {
      try {
        await passwordChangedMail(email);
      } catch (error) {
        console.error("Could not send password-changed email:", error?.message || error);
      }
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Resending OTP incase the user doesn't receive the OTP
const resentOTP = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);

    if (!email) {
      throw Error("Email is required");
    }

    if (!validator.isEmail(email)) {
      throw Error("Invalid Email");
    }

    const otpData = await OTP.findOne({ email });

    // Only resend a code that is still waiting to be entered. The response is
    // the same either way so it doesn't reveal whether the email has an account.
    if (otpData?.otp && !otpData.resetTokenHash) {
      await sendOTPMailSafely(email, otpData.otp);
    }

    return res.status(200).json({
      message: "If a reset code is pending for this email, it has been sent again",
      success: true,
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

module.exports = {
  forgotPassword,
  validateForgotOTP,
  newPassword,
  resentOTP,
};
