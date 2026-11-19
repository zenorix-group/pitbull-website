require("dotenv").config();
const { createHash } = require("node:crypto");
const { createInterface } = require("node:readline/promises");
const { Writable } = require("node:stream");
const mongoose = require("mongoose");
const validator = require("validator");
const User = require("../model/userModel");

// Both callers target the same unique document if initialization races.
const firstAdminId = createHash("sha256").update("PITBULL initial administrator").digest("hex").slice(0, 24);

async function setupAdmin() {
  const uri = process.env.MONGO_URI;
  if (!uri || /<[^>]+>|example\.mongodb\.net/.test(uri)) {
    throw new Error("Set MONGO_URI in server/.env before running administrator setup.");
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("Run administrator setup in an interactive terminal.");
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  if (await User.exists({ role: "superAdmin" })) {
    throw new Error("A super administrator already exists. Sign in or use password reset.");
  }
  await User.init();

  let hideInput = false;
  const output = new Writable({
    write(chunk, encoding, callback) {
      if (hideInput) callback();
      else process.stdout.write(chunk, encoding, callback);
    },
  });
  const input = createInterface({ input: process.stdin, output, terminal: true });
  const abort = new AbortController();
  input.once("close", () => abort.abort());
  const ask = (prompt) => input.question(prompt, { signal: abort.signal });
  async function passwordPrompt(label) {
    process.stdout.write(label);
    hideInput = true;
    try {
      return await ask("");
    } finally {
      hideInput = false;
      process.stdout.write("\n");
    }
  }

  try {
    console.log(`Creating the first PITBULL administrator in database "${mongoose.connection.name}".`);
    if ((await ask("Type CREATE to continue: ")).trim() !== "CREATE") {
      console.log("Setup canceled.");
      return;
    }
    const firstName = (await ask("First name: ")).trim();
    const lastName = (await ask("Last name: ")).trim();
    const email = (await ask("Store administrator email: ")).trim().toLowerCase();
    if (!firstName || !lastName || !validator.isEmail(email)) {
      throw new Error("Enter both names and a valid email address.");
    }
    const password = await passwordPrompt("Password (hidden): ");
    if (Buffer.byteLength(password, "utf8") > 72 || !validator.isStrongPassword(password, { minLength: 12 })) {
      throw new Error("Use at least 12 characters with upper- and lowercase letters, a number, and a symbol. Maximum length is 72 UTF-8 bytes.");
    }
    if (password !== await passwordPrompt("Confirm password (hidden): ")) {
      throw new Error("The passwords did not match.");
    }
    // Preserve existing accounts even when older imports mixed email casing.
    if (await User.exists({ email }).collation({ locale: "en", strength: 2 })) {
      throw new Error("This email already belongs to a store account. Use a dedicated staff email.");
    }
    await User.signup({ firstName, lastName, email, password }, "superAdmin", true, undefined, { id: firstAdminId });
    console.log("Administrator created. Sign in on the store’s /login page.");
  } finally {
    input.close();
  }
}

setupAdmin().catch((error) => {
  if (error.name === "AbortError") {
    console.log("Setup canceled.");
    return;
  }
  if (error.code === 11000) {
    console.error("Setup could not create the account. Check whether setup already ran or the email is in use.");
  } else if (error.name === "MongooseServerSelectionError") {
    console.error("Could not connect to MongoDB. Check the connection settings and network access.");
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
