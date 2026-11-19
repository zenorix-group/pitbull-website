const validator = require("validator");
const StoreEnquiry = require("../../model/storeEnquiryModel");

const allowedTypes = new Set([
  "Product guidance",
  "Bulk order",
  "Distributor enquiry",
  "Showroom visit",
]);

const createStoreEnquiry = async (req, res) => {
  try {
    const { name, company = "", country, email, phone, type, sku = "", quantity = "", message } = req.body;
    if (!name?.trim() || !country?.trim() || !phone?.trim() || !message?.trim()) {
      return res.status(400).json({ error: "Name, country, phone, and message are required" });
    }
    if (!validator.isEmail(String(email || "").trim())) {
      return res.status(400).json({ error: "Enter a valid email address" });
    }
    if (!allowedTypes.has(type)) {
      return res.status(400).json({ error: "Choose a valid enquiry type" });
    }

    const enquiry = await StoreEnquiry.create({
      name: String(name).trim(),
      company: String(company).trim(),
      country: String(country).trim(),
      email: String(email).trim().toLowerCase(),
      phone: String(phone).trim(),
      type,
      sku: String(sku).trim(),
      quantity: String(quantity).trim(),
      message: String(message).trim(),
      ...(req.file ? {
        attachment: {
          filename: req.file.filename,
          originalName: req.file.originalname,
          contentType: req.file.mimetype,
          size: req.file.size,
        },
      } : {}),
    });

    return res.status(201).json({ ok: true, enquiryId: enquiry._id });
  } catch (error) {
    if (req.file?.path) {
      try { require("fs").unlinkSync(req.file.path); } catch { /* Best-effort cleanup. */ }
    }
    console.error("Store enquiry submission failed:", error.message);
    return res.status(500).json({ error: "We could not submit your enquiry. Please try again." });
  }
};

module.exports = { createStoreEnquiry };
