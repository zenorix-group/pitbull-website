const Product = require("../model/productModel");
const { productStatus } = require("./storefrontSeo");

// Keep the same as slugify in client/src/lib/slug.js.
const slugify = (value) => String(value || "")
  .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/&/g, " and ")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// Products get their slug from their name, oldest first. A repeated name adds -2, -3…
const assignSlugs = (products) => {
  const used = new Set();
  return products.map((product) => {
    const base = slugify(product.name) || "product";
    let slug = base;
    for (let copy = 2; used.has(slug); copy += 1) slug = `${base}-${copy}`;
    used.add(slug);
    return { id: String(product._id), slug, updatedAt: product.updatedAt };
  });
};

const TTL_MS = 30_000;
let cache = null;
const loadProductSlugs = () => {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.promise;
  const promise = Product.find({ status: productStatus, isActive: { $ne: false } })
    .select("name updatedAt").sort({ createdAt: 1, _id: 1 }).maxTimeMS(5000).lean().exec()
    .then(assignSlugs);
  cache = { at: Date.now(), promise };
  promise.catch(() => { if (cache?.promise === promise) cache = null; });
  return promise;
};

// A product's address may carry its slug or, in older links, its ID.
const findProductSlug = async (key) => {
  const wanted = String(key).toLowerCase();
  const entries = await loadProductSlugs();
  return entries.find((entry) => entry.slug === wanted || entry.id === wanted) || null;
};

module.exports = { slugify, assignSlugs, loadProductSlugs, findProductSlug };
