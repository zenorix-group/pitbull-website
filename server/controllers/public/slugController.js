const { findProductSlug } = require("../../util/slug");

const getProductSlug = async (req, res) => {
  try {
    const entry = await findProductSlug(req.params.key);
    if (!entry) return res.status(404).json({ error: "Product not found" });
    return res.json({ id: entry.id, slug: entry.slug });
  } catch (error) {
    console.error("Product address lookup failed:", error.message);
    return res.status(503).json({ error: "The catalog is temporarily unavailable." });
  }
};

module.exports = { getProductSlug };
