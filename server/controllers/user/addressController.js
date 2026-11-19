const Address = require("../../model/addressModel");
const mongoose = require("mongoose");

const fields = ["firstName", "lastName", "companyName", "address", "country", "regionState", "city", "pinCode", "email", "phoneNumber"];

function addressInput(body) {
  const input = {};
  for (const field of fields) {
    if (!Object.hasOwn(body, field)) continue;
    const value = body[field];
    if (typeof value === "string" || (field === "pinCode" && typeof value === "number")) {
      input[field] = String(value).trim();
    } else {
      throw new Error("Address fields must contain text.");
    }
  }
  return input;
}

async function getAddresses(req, res) {
  try {
    const addresses = await Address.find({ user: req.user._id });
    return res.json({ addresses });
  } catch (error) {
    console.error("Could not load customer addresses:", error.message);
    return res.status(503).json({ error: "Addresses are temporarily unavailable." });
  }
}

function withOwnedAddress(action) {
  return async (req, res) => {
    const id = req.params.id;
    if (!mongoose.isValidObjectId(id)) return res.status(404).json({ error: "Address not found" });
    try {
      const address = await action({ _id: id, user: req.user._id }, req.body);
      if (!address) return res.status(404).json({ error: "Address not found" });
      return res.json({ address });
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  };
}

const getAddress = withOwnedAddress(filter => Address.findOne(filter));
const deleteAddress = withOwnedAddress(filter => Address.findOneAndDelete(filter));
const updateAddress = withOwnedAddress((filter, body) => Address.findOneAndUpdate(
  filter, { $set: addressInput(body || {}) }, { new: true, runValidators: true }
));

async function createAddress(req, res) {
  try {
    const address = await Address.create({ ...addressInput(req.body || {}), user: req.user._id });
    return res.json({ address });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
}

module.exports = { getAddresses, getAddress, deleteAddress, createAddress, updateAddress };
