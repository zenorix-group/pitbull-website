const mongoose = require("mongoose");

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
  // Set for email-change codes: only this signed-in user can confirm the code.
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 60 * 5, //Expire in 5 minute
  },
});

// The OTP email is sent by the controller that creates the record (see
// controllers/otpController.js), where a mail failure is caught and logged
// instead of surfacing as an unhandled promise rejection.

module.exports = mongoose.model("OTP", otpSchema);
