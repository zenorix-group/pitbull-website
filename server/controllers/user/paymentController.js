function getKey(_req, res) {
  const key = process.env.RAZORPAY_KEY_ID || process.env.KEY_ID;
  if (!key) return res.status(503).json({ error: "Online payments are temporarily unavailable." });
  return res.json({ key });
}

module.exports = { getKey };
