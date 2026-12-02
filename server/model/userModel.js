const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const validator = require("validator");
const { normalizeEmail } = require("../util/normalizeEmail");
const { escapeRegex } = require("../util/escapeRegex");

const { Schema } = mongoose;

const ALL_FEATURES = [
  "dashboard",
  "reports",
  "products",
  "categories",
  "orders",
  "enquiries",
  "payments",
  "coupons",
  "users",
  "banners",
  "announcements",
  "faqs",
];

const UserSchema = new Schema(
  {
    firstName: {
      type: String,
      required: true,
    },
    lastName: {
      type: String,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
    },
    phoneNumber: {
      type: Number,
    },
    dateOfBirth: {
      type: Date,
    },
    role: {
      type: String,
      required: true,
      enum: ["user", "admin", "superAdmin"],
    },
    isActive: {
      type: Boolean,
      required: true,
    },
    profileImgURL: {
      type: String,
    },
    profileImageURL: {
      type: String,
    },
    isEmailVerified: {
      type: Boolean,
      required: true,
    },
    permissions: {
      type: [String],
      default: [],
    },
    isFirstLogin: {
      type: Boolean,
      default: true,
    },
    hasPlacedFirstOrder: {
      type: Boolean,
      default: false,
    },
    firstOrderOfferUsed: {
      type: Boolean,
      default: false,
    },
    rewardPoints: { type: Number, default: 0, min: 0, select: false },
    referralCode: { type: String, unique: true, sparse: true, select: false },
    referredBy: { type: Schema.Types.ObjectId, ref: "User", select: false },
    referralRewardedAt: { type: Date, select: false },
    // When the password last changed (change-password, reset, or a Google
    // takeover reset). Login tokens issued before this moment are rejected by
    // requireAuth, so changing a password signs out every other session.
    passwordChangedAt: { type: Date },
  },
  { timestamps: true }
);

UserSchema.index({ role: 1, createdAt: 1 });

// Looks a user up by email, ignoring case and surrounding spaces. New accounts
// are stored in lowercase; the case-insensitive fallback keeps accounts
// created before emails were normalised reachable.
UserSchema.statics.findByEmail = async function (email, projection) {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  const exact = await this.findOne({ email: normalized }, projection);
  if (exact) return exact;
  return this.findOne(
    { email: { $regex: new RegExp(`^${escapeRegex(normalized, 320)}$`, "i") } },
    projection
  );
};

// Whether a JWT issued at `iat` (seconds) predates the last password change.
UserSchema.methods.tokenIssuedBeforePasswordChange = function (iat) {
  if (!this.passwordChangedAt) return false;
  if (typeof iat !== "number") return true;
  return iat < Math.floor(this.passwordChangedAt.getTime() / 1000);
};

// Used to make "unknown email" take as long as "wrong password" at login, so
// response timing doesn't reveal which emails have accounts.
let dummyHashPromise;
const getDummyHash = () => {
  if (!dummyHashPromise) dummyHashPromise = bcrypt.hash("not-a-real-password", 10);
  return dummyHashPromise;
};

UserSchema.statics.signup = async function (
  userCredentials,
  role,
  isEmailVerified,
  referredBy,
  { id } = {}
) {
  const { password, firstName } = userCredentials;
  const email = normalizeEmail(userCredentials.email);

  // Require only firstName, email and password for signup
  if (!firstName || !email || !password || !role) {
    throw Error("First name, email and password are required");
  }

  if (String(firstName).trim() === "") {
    throw Error("First name is required");
  }

  if (!validator.isEmail(email)) {
    throw Error("Email is not valid");
  }

  if (!validator.isStrongPassword(password)) {
    throw Error("Password is not strong enough");
  }

  // Checking if the email is already registered.
  const exists = await this.findByEmail(email);
  if (exists) {
    throw Error("Email already in use");
  }

  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash(password, salt);

  userCredentials["password"] = hash;

  // remove passwordAgain if provided (guard in case userCredentials isn't a plain object)
  if (
    userCredentials &&
    typeof userCredentials === "object" &&
    Object.prototype.hasOwnProperty.call(userCredentials, "passwordAgain")
  ) {
    delete userCredentials["passwordAgain"];
  }

  // Normalize permissions field from incoming data (could be array, stringified JSON or single string)
  let permissionsNormalized = [];
  if (role === "superAdmin") {
    // superAdmin gets full access
    permissionsNormalized = ALL_FEATURES;
  } else if (userCredentials.permissions) {
    if (Array.isArray(userCredentials.permissions)) {
      permissionsNormalized = userCredentials.permissions;
    } else if (typeof userCredentials.permissions === "string") {
      try {
        const parsed = JSON.parse(userCredentials.permissions);
        if (Array.isArray(parsed)) permissionsNormalized = parsed;
        else permissionsNormalized = [userCredentials.permissions];
      } catch (e) {
        permissionsNormalized = [userCredentials.permissions];
      }
    }
  }

  const user = await this.create({
    ...(id && { _id: id }),
    firstName: userCredentials.firstName,
    lastName: userCredentials.lastName,
    email,
    password: userCredentials.password,
    phoneNumber: userCredentials.phoneNumber,
    dateOfBirth: userCredentials.dateOfBirth,
    profileImgURL: userCredentials.profileImgURL,
    ...(role === "user" && referredBy && { referredBy }),
    isActive: true,
    role,
    isEmailVerified,
    permissions: permissionsNormalized,
  });

  user.password = "";

  return user;
};

UserSchema.statics.managersignup = async function (
  userCredentials,
  role,
  isEmailVerified
) {
  const { email, password, passwordAgain, firstName, lastName } =
    userCredentials;

  

  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash(password, salt);

  userCredentials["password"] = hash;

  if (
    userCredentials &&
    typeof userCredentials === "object" &&
    Object.prototype.hasOwnProperty.call(userCredentials, "passwordAgain")
  ) {
    delete userCredentials["passwordAgain"];
  }

  // Normalize permissions for managers/superAdmin creation
  let permissionsNormalized = [];
  if (role === "superAdmin") {
    permissionsNormalized = ALL_FEATURES;
  } else if (userCredentials.permissions) {
    if (Array.isArray(userCredentials.permissions)) {
      permissionsNormalized = userCredentials.permissions;
    } else if (typeof userCredentials.permissions === "string") {
      try {
        const parsed = JSON.parse(userCredentials.permissions);
        if (Array.isArray(parsed)) permissionsNormalized = parsed;
      } catch (e) {
        permissionsNormalized = [userCredentials.permissions];
      }
    }
  }

  const user = await this.create({
    ...userCredentials,
    isActive: true,
    role,
    isEmailVerified,
    permissions: permissionsNormalized,
  });

  user.password = "";

  return user;
};

UserSchema.statics.login = async function (rawEmail, password) {
  const email = normalizeEmail(rawEmail);
  if (!email || !password || typeof password !== "string") {
    throw Error("All fields are required");
  }

  if (!validator.isEmail(email)) {
    throw Error("Email is not valid");
  }

  // One message for "no such account", "wrong password" and "account has no
  // password" (Google-only) so the login form can't be used to discover which
  // emails are registered. The password is checked before the blocked status
  // is revealed, so only the real owner learns that an account is blocked.
  const invalid = "Invalid email or password";

  const user = await this.findByEmail(email);
  if (!user || !user.password) {
    await bcrypt.compare(password, await getDummyHash());
    throw Error(invalid);
  }

  const match = await bcrypt.compare(password, user.password);

  if (!match) {
    throw Error(invalid);
  }

  if (!user.isActive) {
    throw Error(
      "Your account is blocked. Contact customer care for further details"
    );
  }

  user.password = "";

  return user;
};

UserSchema.statics.changePassword = async function (
  _id,
  currentPassword,
  password,
  passwordAgain
) {
  if (password !== passwordAgain) {
    throw Error("Password doesn't match");
  }

  if (!validator.isStrongPassword(password)) {
    throw Error("Password is not strong enough");
  }
  const exists = await this.findOne({ _id });
  if (!exists) {
    throw Error("Cannot find email");
  }

  if (!exists.password || typeof currentPassword !== "string") {
    throw Error("Current Password is wrong");
  }

  const match = await bcrypt.compare(currentPassword, exists.password);

  if (!match) {
    throw Error("Current Password is wrong");
  }

  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash(password, salt);

  let user = await this.updateOne(
    { _id },
    { $set: { password: hash, passwordChangedAt: new Date() } }
  );

  return user;
};

const User = mongoose.model("User", UserSchema);

module.exports = User;
