const mongoose = require("mongoose");
const { sendOTPMail } = require("../util/mailFunction");

const otpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
  },
  otp: {
    type: Number,
    required: true,
  },
  // Failed validation attempts; the OTP is discarded after too many.
  attempts: {
    type: Number,
    default: 0,
  },
  // SHA-256 hash of the single-use password-reset token issued once the OTP is validated.
  resetTokenHash: {
    type: String,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 60 * 5, //Expire in 5 minute
  },
});

async function sendVerificationEmail(email, otp) {
  try {
    await sendOTPMail(email, otp);
  } catch (error) {
    console.log("Error occurred while sending email: ", error);
    throw error;
  }
}
otpSchema.pre("save", async function (next) {
  if (this.isNew) {
    await sendVerificationEmail(this.email, this.otp);
  }
  next();
});

module.exports = mongoose.model("OTP", otpSchema);
