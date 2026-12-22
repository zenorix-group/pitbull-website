const mongoose = require("mongoose");
const Product = require("../../model/productModel");
const Category = require("../../model/categoryModel");
const { slugify } = require("../../util/slug");

const groups = [
  ["esd", /\besd\b|electrical/i],
  ["accessories", /accessor/i],
  ["ppe", /\bvests?\b|\bppe\b|helmets?/i],
  ["work-shoes", /work[ -]?(?:wear|shoes)|coverall|uniform|jacket|trouser|shirt/i],
];
const types = {
  "High Ankle Boots": /high[ -]?(?:ankle|top)/i,
  "Low Ankle Boots": /low[ -]?(?:ankle|top)/i,
  "Slip-on Shoes": /slip[ -]?on|executive|formal/i,
};
const protections = {
  "S3 SRC": /\bS3[\s/-]+SRC\b/i,
  S1P: /\bS1P\b/i,
  "ESD Class 1": /\bESD[\s/-]+(?:Class[\s/-]+)?1\b/i,
};
const applications = ["Light", "Medium", "Heavy"];
const industries = [
  "Assembly", "Automotive", "Catering", "Chemical", "Cleaning", "Construction",
  "Food & beverages", "Industry", "Logistics", "Medical", "Mining", "Oil & Gas",
  "Tactical", "Uniform",
];
const safetyBadges = ["S3", "S1P", "WRU", "SRC", "HRO", "ESD", "CI", "HI"];
const orders = {
  recommended: { createdAt: -1, _id: 1 },
  "name-asc": { name: 1, _id: 1 },
  "name-desc": { name: -1, _id: 1 },
  "price-asc": { price: 1, _id: 1 },
  "price-desc": { price: -1, _id: 1 },
};
const fields = "name category description price imageURL status stockQuantity rating offer markup sku application industries safetyBadges";

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const idPattern = /^[a-f\d]{24}$/i;

function positiveInteger(value, fallback, max) {
  const parsed = typeof value === "string" && /^\d{1,8}$/.test(value) ? Number(value) : fallback;
  return Math.max(1, Math.min(max, parsed));
}

function priceParam(value) {
  if (typeof value !== "string" || !/^\d{1,8}(?:\.\d{1,2})?$/.test(value)) return null;
  return Number(value);
}

function selectedPatterns(value, definitions) {
  if (typeof value !== "string" || value.length > 150) return [];
  return [...new Set(value.split(","))].filter(item => Object.hasOwn(definitions, item)).map(item => definitions[item]);
}

function selectedValues(value, options) {
  if (typeof value !== "string" || value.length > 250) return [];
  return [...new Set(value.split(",").map(item => item.trim()))].filter(item => options.includes(item));
}

function pickedIds(query) {
  if (typeof query.ids !== "string") return [];
  return [...new Set(query.ids.split(","))].filter(id => idPattern.test(id)).slice(0, 16);
}

function catalogFilter(query, categories) {
  const type = selectedPatterns(query.type, types);
  const protection = selectedPatterns(query.protection, protections);
  const group = query.category === "work-wear" ? "work-shoes" : query.category;
  // A category page sends its slug; an unknown one matches no products.
  const bySlug = typeof query.categorySlug === "string" && query.categorySlug
    ? categories.find(category => slugify(category.name) === query.categorySlug)?._id || new mongoose.Types.ObjectId()
    : null;
  const requestedCategory = bySlug ? String(bySlug) : query.categoryId || query.category;
  const categoryId = typeof requestedCategory === "string" && idPattern.test(requestedCategory)
    ? new mongoose.Types.ObjectId(requestedCategory) : null;
  const inStock = query.inStock === "1";
  const minPrice = priceParam(query.minPrice);
  const maxPrice = priceParam(query.maxPrice);
  const selectedApplications = selectedValues(query.application, applications);
  const selectedIndustries = selectedValues(query.industry, industries);
  const selectedSafetyBadges = selectedValues(query.safetyBadge, safetyBadges);
  const rating = typeof query.rating === "string" && /^[1-5]$/.test(query.rating) ? Number(query.rating) : null;
  const search = typeof query.search === "string" ? query.search.trim().slice(0, 120) : "";
  const terms = search.split(/\s+/).filter(Boolean).slice(0, 8).map(value => new RegExp(escapeRegex(value), "i"));
  // Products picked by hand (the homepage), in the order they were picked.
  const ids = pickedIds(query);
  const filter = {
    ...(ids.length && { _id: { $in: ids.map(id => new mongoose.Types.ObjectId(id)) } }),
    isActive: { $ne: false },
    status: { $in: inStock ? ["published", "low quantity"] : ["published", "low quantity", "out of stock"] },
    ...(inStock && { stockQuantity: { $gt: 0 } }),
    category: {
      $nin: categories.filter(category => category.isActive === false).map(category => category._id),
      ...(categoryId && { $eq: categoryId }),
    },
    ...(rating && { rating: { $gte: rating }, numberOfReviews: { $gt: 0 } }),
    ...(minPrice !== null || maxPrice !== null ? {
      price: { ...(minPrice !== null && { $gte: minPrice }), ...(maxPrice !== null && { $lte: maxPrice }) },
    } : {}),
    ...(selectedApplications.length && { application: { $in: selectedApplications } }),
    ...(selectedIndustries.length && { industries: { $in: selectedIndustries } }),
    ...(selectedSafetyBadges.length && { safetyBadges: { $in: selectedSafetyBadges } }),
  };
  const conditions = [];
  const matchingCategories = patterns => categories.filter(category =>
    patterns.some(pattern => pattern.test(category.name))
  ).map(category => category._id);
  const textMatches = patterns => [
    { name: { $in: patterns } }, { description: { $in: patterns } }, { category: { $in: matchingCategories(patterns) } },
  ];

  if (terms.length) {
    for (const term of terms) conditions.push({ $or: [
      ...textMatches([term]), { sku: term },
    ] });
  }
  if (type.length) conditions.push({ $or: [
    ...textMatches(type),
    { "attributes.value": { $in: type } },
  ] });
  if (protection.length) conditions.push({ "attributes.value": { $in: protection } });
  if (typeof query.size === "string" && /^(?:[2-5]\d|60)$/.test(query.size)) {
    conditions.push({ attributes: { $elemMatch: {
      name: /\bsize\b|^EU\b/i,
      value: new RegExp(`\\b${query.size}\\b`),
      ...(inStock && { $or: [{ quantity: { $gt: 0 } }, { quantity: { $exists: false } }] }),
    } } });
  }
  const groupIndex = groups.findIndex(([key]) => key === group);
  if (groupIndex >= 0) conditions.push({ $or: textMatches([groups[groupIndex][1]]) });
  const excluded = group === "safety-shoes" ? groups : groupIndex > 0 ? groups.slice(0, groupIndex) : [];
  if (excluded.length) conditions.push({ $nor: textMatches(excluded.map(([, regex]) => regex)) });
  return conditions.length ? { ...filter, $and: conditions } : filter;
}

// Categories change rarely, so a warm server reuses them for 30 seconds instead of asking the database
// on every catalog request. A failed load is not kept.
const CATEGORY_TTL_MS = 30_000;
let categoryCache = null;
function loadCategories() {
  if (categoryCache && Date.now() - categoryCache.at < CATEGORY_TTL_MS) return categoryCache.promise;
  const promise = Category.find().select("name isActive description imgURL").sort({ name: 1, _id: 1 }).maxTimeMS(5000).lean().exec();
  categoryCache = { at: Date.now(), promise };
  promise.catch(() => { if (categoryCache?.promise === promise) categoryCache = null; });
  return promise;
}

async function getCatalog(req, res) {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "The catalog is temporarily unavailable." });
  const query = req.query;
  const requestedPage = positiveInteger(query.page, 1, 100000);
  const limit = positiveInteger(query.limit, 12, 48);
  const sort = typeof query.sort === "string" && Object.hasOwn(orders, query.sort) ? orders[query.sort] : orders.recommended;
  try {
    const categories = await loadCategories();
    const filter = catalogFilter(query, categories);
    const findPage = page => Product.find(filter).select(fields).sort(sort).skip((page - 1) * limit).limit(limit).maxTimeMS(7000).lean();
    // Count and fetch together: one database round trip instead of two.
    const [total, firstTry] = await Promise.all([Product.countDocuments(filter).maxTimeMS(7000), findPage(requestedPage)]);
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(pages, requestedPage);
    // Only a page past the end needs a second query (the last page instead).
    const rows = !total ? [] : page === requestedPage ? firstTry : await findPage(page);
    const byId = new Map(categories.map(category => [String(category._id), category.name]));
    const order = pickedIds(query);
    if (order.length) rows.sort((a, b) => order.indexOf(String(a._id)) - order.indexOf(String(b._id)));
    const products = rows.map(product => ({
      ...product,
      category: { _id: product.category, name: byId.get(String(product.category)) },
    }));
    // How many products each collection holds (shown on the shop page's collection tiles).
    let counts = new Map();
    try {
      const rowsByCategory = await Product.aggregate([{ $match: catalogFilter({}, categories) }, { $group: { _id: "$category", models: { $sum: 1 } } }]).option({ maxTimeMS: 7000 });
      counts = new Map(rowsByCategory.map(row => [String(row._id), row.models]));
    } catch { /* the tiles simply omit the count */ }
    const selectableCategories = categories.filter(category => category.isActive !== false).map(({ _id, name, description, imgURL }) => ({
      _id, name, description, imgURL, ...(counts.size && { models: counts.get(String(_id)) || 0 }),
    }));
    return res.json({ products, total, page, pages, categories: selectableCategories });
  } catch (error) {
    console.error("Catalog request failed:", error.code || error.name);
    return res.status(503).json({ error: "The catalog is temporarily unavailable." });
  }
}

module.exports = { getCatalog };
