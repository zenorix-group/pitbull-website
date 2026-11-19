const FAQ = require('../../model/faqModel');
const mongoose = require("mongoose");

const getPublicFaqs = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "FAQs are temporarily unavailable." });
  }
  try {
    const faqs = await FAQ.find({ isActive: true }).select("question answer")
      .sort({ order: 1, createdAt: 1, _id: 1 }).maxTimeMS(4000).lean();
    return res.status(200).json({ success: true, faqs });
  } catch (err) {
    console.error(err);
    return res.status(503).json({ error: "FAQs are temporarily unavailable." });
  }
};

module.exports = { getPublicFaqs };
