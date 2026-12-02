const User = require("../model/userModel");
const OTP = require("../model/otpModel");
const jwt = require("jsonwebtoken");
const validator = require("validator");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const { sendOTPMail, passwordChangedMail } = require("../util/mailFunction");

const MAX_OTP_ATTEMPTS = 5;
const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");
const generateOTP = () => crypto.randomInt(100000, 1000000);

// Sending OTP to email for validation
const sendOTP = async (req, res) => {
  console.log("Sending OTP  to email for validation", req.body);
  try {
    const { email } = req.body;
    if (!email) {
      throw Error("Provide an Email");
    }

    if (!validator.isEmail(email)) {
      throw Error("Invalid Email");
    }

    const user = await User.findOne({ email });

    if (user) {
      throw Error("Email is already registered");
    }

    let otp = generateOTP();

    const exists = await OTP.findOne({ email });

    if (exists) {
      throw Error("OTP already send");
    }

    await OTP.create({ email, otp });

    res.status(200).json({ success: true, message: "OTP sent Successfully" });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Validating above OTP
const validateOTP = async (req, res) => {
  const { email, otp } = req.body;

  try {
    const data = await OTP.findOne({ email });

    if (!data) {
      throw Error("OTP expired");
    }

    if (otp !== data.otp) {
      throw Error("OTP is not matched");
    }

    res.status(200).json({
      success: true,
      message: "OTP validation Success",
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Incase the user forget the password can reset after verifying otp
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      throw Error("Provide an Email");
    }

    if (!validator.isEmail(email)) {
      throw Error("Invalid Email");
    }

    const user = await User.findOne({ email });

    if (!user) {
      throw Error("Email is not Registered");
    }

    const otpExists = await OTP.findOne({ email });

    if (otpExists) {
      await OTP.findOneAndDelete({ _id: otpExists._id });
    }

    let otp = generateOTP();

    await OTP.create({ email, otp });

    res
      .status(200)
      .json({ msg: "OTP is send to your email Address", success: true });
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
    const { email, otp } = req.body;

    if (!email || !otp) {
      throw Error("All fields are required");
    }

    if (!validator.isEmail(email)) {
      throw Error("Invalid Email");
    }

    const user = await User.findOne({ email });

    if (!user) {
      throw Error("Email is not Registered");
    }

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
    const { email, password, passwordAgain, resetToken } = req.body;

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

    const oldUserData = await User.findOne({ email });

    if (!oldUserData) {
      throw Error("Email is not Registered");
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
        },
      }
    );

    if (user) {
      Promise.resolve()
        .then(() => passwordChangedMail(email))
        .catch((error) => console.log("Error occurred while sending email: ", error));
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Resending OTP incase the user doesn't receive the OTP
const resentOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      throw Error("Email is required");
    }

    if (!validator.isEmail(email)) {
      throw Error("Invalid Email");
    }

    const otpData = await OTP.findOne({ email });

    if (!otpData) {
      throw Error("No OTP found in this email. Try again...");
    }

    if (otpData.otp) {
      sendOTPMail(email, otpData.otp);
    } else {
      throw Error("Cannot find OTP");
    }

    res.status(200).json({ message: "OTP resend successfully", success: true });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

module.exports = {
  sendOTP,
  validateOTP,
  forgotPassword,
  validateForgotOTP,
  newPassword,
  resentOTP,
};
