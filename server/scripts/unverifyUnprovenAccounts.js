// Marks customer accounts as unverified when their email was never proven.
//
// Until recently email/password signup set isEmailVerified without proving the
// address. An account is treated as unproven when it:
//   - has a password (Google sign-in accounts are created without one),
//   - has no googleId (the User model has no such field today, so this only
//     guards against one being added later), and
//   - has no passwordChangedAt (a password reset by emailed code proves the email).
// Only role "user" accounts are changed; staff accounts are reported, not touched.
//
// Dry run by default; pass --apply to write changes.
require("dotenv").config({ path: __dirname + "/../.env" });
const mongoose = require("mongoose");
const User = require("../model/userModel");

const apply = process.argv.includes("--apply");

const unproven = {
  password: { $exists: true, $nin: [null, ""] },
  googleId: { $exists: false },
  passwordChangedAt: null,
  isEmailVerified: true,
};

async function run() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGO_URI not defined in environment.");
    process.exit(1);
  }
  await mongoose.connect(uri);
  console.log(`Connected to MongoDB. Mode: ${apply ? "APPLY" : "DRY RUN (pass --apply to write)"}`);

  const [customers, staff] = await Promise.all([
    User.countDocuments({ ...unproven, role: "user" }),
    User.countDocuments({ ...unproven, role: { $ne: "user" } }),
  ]);
  console.log(`Customer accounts with an unproven email: ${customers}`);
  console.log(`Staff accounts matching the same rule (not changed): ${staff}`);

  if (apply && customers) {
    const result = await User.updateMany({ ...unproven, role: "user" }, { $set: { isEmailVerified: false } });
    console.log(`Marked ${result.modifiedCount} accounts as unverified.`);
  } else {
    console.log(`Would mark ${customers} accounts as unverified.`);
  }
  await mongoose.disconnect();
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
