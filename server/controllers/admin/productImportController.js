const mongoose = require("mongoose");
const ExcelJS = require("exceljs");
const Product = require("../../model/productModel");
const Category = require("../../model/categoryModel");
const { buildProductImportTemplate } = require("../../util/productImportTemplate");
const {
  SAFETY_BADGES, APPLICATIONS, INDUSTRIES, STATUSES, FEATURE_POINT_COUNT, TECHNICAL_LABELS,
} = require("../../constants/productImportColumns");

const normalizeHeader = (value) => String(value || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
const cellText = (cell) => {
  if (cell?.value instanceof Date) return cell.value.toISOString().slice(0, 10);
  if (cell?.text !== undefined && cell.text !== "") return String(cell.text).trim();
  const value = cell?.value;
  if (value && typeof value === "object" && "text" in value) return String(value.text).trim();
  return value === null || value === undefined ? "" : String(value).trim();
};
const toNumber = (value, label, { optional = false, min = 0, max = Number.MAX_SAFE_INTEGER } = {}) => {
  if (value === "" && optional) return undefined;
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) throw new Error(`${label} must be a number from ${min} to ${max}`);
  return number;
};

const splitList = (value, separator = /[,\n]/) => value.split(separator).map((item) => item.trim()).filter(Boolean);

// Match values to the allowed spelling, ignoring case.
const pickOptions = (value, allowed, label) => splitList(value).map((item) => {
  const match = allowed.find((option) => option.toLowerCase() === item.toLowerCase());
  if (!match) throw new Error(`${label} "${item}" is not one of: ${allowed.join(", ")}`);
  return match;
});

// Colour and size are stored as attributes, the same way the product page saves them.
// A value the product already has keeps its stock and image settings.
const mergeOptions = (attributes, groups) => groups.reduce((current, { name, aliases, values }) => {
  const isOption = (attribute) => aliases.includes(String(attribute?.name || "").trim().toLowerCase());
  const saved = current.filter(isOption);
  return [
    ...current.filter((attribute) => !isOption(attribute)),
    ...values.map(({ value, hex }) => {
      const found = saved.find((attribute) => attribute.value === value);
      if (found) return hex ? { ...found, hex } : found;
      return { name, value, quantity: 0, isHighlight: true, imageIndex: 1, ...(hex && { hex }) };
    }),
  ];
}, attributes);

// "Black #111111" is a colour with its swatch; a name alone keeps the swatch it already has.
const parseColour = (entry) => {
  const match = entry.match(/^(.*?)\s*(#(?:[0-9a-f]{3}|[0-9a-f]{6}))$/i);
  return match && match[1] ? { value: match[1].trim(), hex: match[2] } : { value: entry, hex: "" };
};

const downloadImportTemplate = async (_req, res) => {
  try {
    const categories = await Category.find({}).select("name").sort({ name: 1 }).lean();
    const workbook = buildProductImportTemplate(categories.map((category) => category.name));
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", 'attachment; filename="pitbull-product-import-template.xlsx"');
    await workbook.xlsx.write(res);
    return res.end();
  } catch (error) {
    console.error("Product import template failed:", error.message);
    return res.status(500).json({ error: "Could not create the template. Please try again." });
  }
};

const importProducts = async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose a CSV or Excel file to import" });

  try {
    const workbook = new ExcelJS.Workbook();
    const extension = require("path").extname(req.file.originalname).toLowerCase();
    if (extension === ".csv") {
      const { Readable } = require("stream");
      // Keep CSV cells as typed, so dates and codes are not converted.
      await workbook.csv.read(Readable.from([req.file.buffer.toString("utf8").replace(/^\uFEFF/, "")]), { map: (value) => value });
    } else {
      await workbook.xlsx.load(req.file.buffer);
    }

    const sheet = workbook.worksheets[0];
    if (!sheet || sheet.rowCount < 2) return res.status(400).json({ error: "The sheet needs a header row and at least one product row" });
    if (sheet.rowCount > 1001) return res.status(400).json({ error: "Import up to 1,000 products at a time" });

    const headerMap = new Map();
    sheet.getRow(1).eachCell((cell, column) => headerMap.set(normalizeHeader(cellText(cell)), column));
    const read = (row, ...names) => {
      for (const name of names) {
        const column = headerMap.get(normalizeHeader(name));
        if (column) return cellText(row.getCell(column));
      }
      return "";
    };
    const requiredHeaders = ["sku", "name", "category", "description", "price", "stockQuantity", "imageURL"];
    const missing = requiredHeaders.filter((header) => !headerMap.has(normalizeHeader(header)));
    if (missing.length) return res.status(400).json({ error: `Missing required columns: ${missing.join(", ")}` });

    const errors = [];
    let failed = 0;
    const seenSkus = new Set();
    const seenIds = new Set();
    let created = 0;
    let updated = 0;
    for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
      const row = sheet.getRow(rowNumber);
      const values = {};
      headerMap.forEach((column, header) => { values[header] = cellText(row.getCell(column)); });
      if (Object.values(values).every((value) => !value)) continue;

      try {
        // An exported row is matched by its Product ID; a new one by SKU.
        const productId = read(row, "Product ID");
        const sku = read(row, "sku").toUpperCase();
        if (!sku && !productId) throw new Error("SKU is required");
        if (sku.length > 80) throw new Error("SKU must be 80 characters or fewer");
        if (sku && seenSkus.has(sku)) throw new Error("SKU appears more than once in this file");
        if (productId && seenIds.has(productId)) throw new Error("Product ID appears more than once in this file");
        if (sku) seenSkus.add(sku);
        if (productId) seenIds.add(productId);

        const filter = productId ? { _id: productId } : { sku };
        if (productId && !mongoose.Types.ObjectId.isValid(productId)) throw new Error("Product ID is not valid");
        const existing = await Product.findOne(filter).select("_id attributes safetyBadges application industries").lean();
        if (productId && !existing) throw new Error("No product has this Product ID. Clear it to add the row as a new product.");

        const name = read(row, "name");
        const description = read(row, "description", "shortDescription");
        const imageURL = read(row, "imageURL", "imageUrl", "image");
        if (!name || name.length > 180) throw new Error("Name is required and must be 180 characters or fewer");
        if (!description || description.length > 125) throw new Error("Description is required and must be 125 characters or fewer");
        if (!imageURL || imageURL.length > 2000) throw new Error("Image URL or stored image path is required");

        const categoryValue = read(row, "category");
        let category;
        if (mongoose.Types.ObjectId.isValid(categoryValue)) category = await Category.findById(categoryValue).select("_id").lean();
        if (!category) {
          const safeCategoryName = categoryValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          category = await Category.findOne({ name: { $regex: `^${safeCategoryName}$`, $options: "i" } }).select("_id").lean();
        }
        if (!category) throw new Error(`Category not found: ${categoryValue}`);

        // Left out when blank, so an existing product keeps its status (new ones default to draft).
        const status = read(row, "status").toLowerCase();
        if (status && !STATUSES.includes(status)) {
          throw new Error("Status must be draft, published, out of stock, low quantity, or unpublished");
        }
        const payload = {
          ...(sku && { sku }),
          name,
          description,
          category: category._id,
          imageURL,
          price: toNumber(read(row, "price", "priceEUR", "priceAED", "priceINR"), "Price"),
          stockQuantity: toNumber(read(row, "stockQuantity", "stock", "quantity"), "Stock quantity"),
        };

        if (status) payload.status = status;
        const active = read(row, "isActive", "active").toLowerCase();
        if (active) payload.isActive = !["false", "no", "0"].includes(active);

        const longDescription = read(row, "longDescription");
        if (longDescription) payload.longDescription = longDescription;
        const shippingWeight = read(row, "shippingWeightGrams");
        if (shippingWeight) {
          const grams = Number(shippingWeight);
          if (!Number.isSafeInteger(grams) || grams < 1 || grams > 100000) throw new Error("Shipping weight must be a whole number from 1 to 100,000 grams");
          payload.shippingWeightGrams = grams;
        }
        const numericFields = [
          ["costPrice", ["costPrice"]],
          ["markup", ["markup", "mrp"]],
          ["offer", ["offer", "offerPercent"], 100],
          ["gstPercent", ["gstPercent", "gst"], 100],
        ];
        for (const [field, aliases, max] of numericFields) {
          const raw = read(row, ...aliases);
          const parsed = toNumber(raw, field, { optional: true, max: max || Number.MAX_SAFE_INTEGER });
          if (parsed !== undefined) payload[field] = parsed;
        }
        const hsnCode = read(row, "hsnCode");
        const batchNo = read(row, "batchNo");
        if (hsnCode) payload.hsnCode = hsnCode.slice(0, 40);
        if (batchNo) payload.batchNo = batchNo.slice(0, 80);
        const expiryDate = read(row, "expiryDate");
        if (expiryDate) {
          const parsedDate = new Date(expiryDate);
          if (Number.isNaN(parsedDate.getTime())) throw new Error("Expiry date is not valid");
          payload.expiryDate = parsedDate;
        }

        // Blank optional cells are left out, so they never erase what a product already has.
        const gallery = splitList(read(row, "moreImageURLs", "moreImageURL"), /[|\n]/);
        if (gallery.length) payload.moreImageURL = gallery;
        Object.entries(TECHNICAL_LABELS).forEach(([key, [label]]) => {
          const value = read(row, label);
          if (value) payload[`technicalOverview.${key}`] = value;
        });
        const featurePoints = Array.from({ length: FEATURE_POINT_COUNT }, (_, index) => ({
          title: read(row, `Feature ${index + 1} Title`).slice(0, 40),
          value: read(row, `Feature ${index + 1} Detail`).slice(0, 160),
        })).filter((point) => point.title || point.value);
        if (featurePoints.length) payload.featurePoints = featurePoints;
        const faqs = [];
        for (let index = 1; headerMap.has(`faq${index}question`); index += 1) {
          const question = read(row, `FAQ ${index} Question`);
          const answer = read(row, `FAQ ${index} Answer`);
          if (!question && !answer) continue;
          if (!question || !answer) throw new Error(`FAQ ${index} needs both a question and an answer`);
          faqs.push({ question, answer });
        }
        if (faqs.length) payload.faqs = faqs;
        const features = splitList(read(row, "All Features"), /[|\n]/).slice(0, 40).map((item) => item.slice(0, 160));
        if (features.length) payload.features = features;
        for (const [field, header, allowed] of [
          ["safetyBadges", "Safety Badges", SAFETY_BADGES],
          ["application", "Application", APPLICATIONS],
          ["industries", "Industries", INDUSTRIES],
        ]) {
          const value = read(row, header);
          // Values the product already has stay valid.
          if (value) payload[field] = pickOptions(value, [...allowed, ...(existing?.[field] || [])], header);
        }
        // The offer % follows the strike price, as it does on the product page.
        if (payload.markup > 0 && !read(row, "offer", "offerPercent")) {
          payload.offer = Math.max(0, Math.round(((payload.markup - payload.price) / payload.markup) * 100));
        }

        const optionGroups = [
          { name: "Colour", aliases: ["colour", "color"], values: splitList(read(row, "Colour Options", "colours")).map(parseColour) },
          { name: "Size", aliases: ["size", "sizes"], values: splitList(read(row, "Size Options", "sizes")).map((value) => ({ value, hex: "" })) },
        ].filter((group) => group.values.length);
        if (optionGroups.length) payload.attributes = mergeOptions(existing?.attributes || [], optionGroups);

        const insertDefaults = {};
        if (!payload.moreImageURL) insertDefaults.moreImageURL = [];
        if (!payload.attributes) insertDefaults.attributes = [];
        await Product.findOneAndUpdate(
          filter,
          { $set: payload, $setOnInsert: insertDefaults },
          { new: true, upsert: !productId, runValidators: true, setDefaultsOnInsert: true }
        );
        if (existing) updated += 1;
        else created += 1;
      } catch (error) {
        failed += 1;
        if (errors.length < 100) errors.push({ row: rowNumber, error: error.message || "Invalid product row" });
      }
    }

    return res.status(200).json({ created, updated, failed, errors });
  } catch (error) {
    console.error("Product import failed:", error.message);
    return res.status(400).json({ error: "Could not read this file. Check its format and try again." });
  }
};

module.exports = { importProducts, downloadImportTemplate };
