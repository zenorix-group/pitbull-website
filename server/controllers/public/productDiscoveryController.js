const mongoose = require("mongoose");
const Product = require("../../model/productModel");

const idPattern = /^[a-f0-9]{24}$/i;
const available = { status: { $in: ["published", "low quantity"] }, stockQuantity: { $gt: 0 }, isActive: { $ne: false } };
const visible = { status: { $in: ["published", "low quantity", "out of stock"] }, isActive: { $ne: false } };
const fields = "name imageURL description price rating numberOfReviews stockQuantity currency category safetyBadges";
const priority = { numberOfReviews: -1, rating: -1, createdAt: -1, _id: 1 };

async function getProductDiscovery(req, res) {
  res.set("Cache-Control", "no-store");
  const { viewed = [], current } = req.body || {};
  if (!Array.isArray(viewed) || viewed.length > 12 || viewed.some(id => typeof id !== "string" || !idPattern.test(id)) ||
    (current !== undefined && (typeof current !== "string" || !idPattern.test(current)))) {
    return res.status(400).json({ error: "Invalid product history." });
  }
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "Product discovery is temporarily unavailable." });

  try {
    const currentId = current?.toLowerCase();
    const history = [...new Set(viewed.map(id => id.toLowerCase()))];
    const lookup = [...new Set([...history, ...(currentId ? [currentId] : [])])];
    const catalog = lookup.length ? await Product.find({ ...visible, _id: { $in: lookup } }).select(fields).lean() : [];
    const byId = new Map(catalog.map(product => [String(product._id), product]));
    const recent = history.filter(id => id !== currentId).map(id => byId.get(id)).filter(Boolean).slice(0, 6);
    const currentProduct = byId.get(currentId);
    const exclude = new Set(lookup);
    let related = [];
    let recommended = [];

    if (currentId) {
      if (currentProduct?.category) {
        related = await Product.find({ ...available, category: currentProduct.category, _id: { $nin: [...exclude] } })
          .select(fields).sort(priority).limit(4).lean();
      }
      // Same-category items come first; any free slots are filled from the rest of the store.
      if (related.length < 4) {
        const taken = [...exclude, ...related.map(product => String(product._id))];
        const more = await Product.find({ ...available, _id: { $nin: taken } })
          .select(fields).sort(priority).limit(4 - related.length).lean();
        related.push(...more);
      }
    } else {
      const categories = [...new Set(recent.slice(0, 3).map(product => product.category).filter(Boolean).map(String))];
      if (categories.length) {
        recommended = await Product.find({ ...available, category: { $in: categories }, _id: { $nin: [...exclude] } })
          .select(fields).sort(priority).limit(4).lean();
        recommended.forEach(product => exclude.add(String(product._id)));
      }
      if (recommended.length < 4) {
        const fallback = await Product.find({ ...available, _id: { $nin: [...exclude] } })
          .select(fields).sort(priority).limit(4 - recommended.length).lean();
        recommended.push(...fallback);
      }
    }
    return res.json({ recent, related, recommended });
  } catch (error) {
    console.error("Product discovery unavailable:", error.code || error.name);
    return res.status(503).json({ error: "Product discovery is temporarily unavailable." });
  }
}

module.exports = { getProductDiscovery };
