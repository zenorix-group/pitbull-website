const mongoose = require("mongoose");
const ExcelJS = require("exceljs");
const Product = require("../../model/productModel");
const Category = require("../../model/categoryModel");

const normalizeHeader = (value) => String(value || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
const cellText = (cell) => {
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

const importProducts = async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose a CSV or Excel file to import" });

  try {
    const workbook = new ExcelJS.Workbook();
    const extension = require("path").extname(req.file.originalname).toLowerCase();
    if (extension === ".csv") {
      const { Readable } = require("stream");
      await workbook.csv.read(Readable.from([req.file.buffer.toString("utf8")]));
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
    let created = 0;
    let updated = 0;
    for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
      const row = sheet.getRow(rowNumber);
      const values = {};
      headerMap.forEach((column, header) => { values[header] = cellText(row.getCell(column)); });
      if (Object.values(values).every((value) => !value)) continue;

      try {
        const sku = read(row, "sku").toUpperCase();
        if (!sku) throw new Error("SKU is required");
        if (sku.length > 80) throw new Error("SKU must be 80 characters or fewer");
        if (seenSkus.has(sku)) throw new Error("SKU appears more than once in this file");
        seenSkus.add(sku);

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

        const status = read(row, "status") || "draft";
        if (!["draft", "published", "out of stock", "low quantity", "unpublished"].includes(status)) {
          throw new Error("Status must be draft, published, out of stock, low quantity, or unpublished");
        }
        const payload = {
          sku,
          name,
          description,
          category: category._id,
          imageURL,
          price: toNumber(read(row, "price", "priceINR"), "Price"),
          stockQuantity: toNumber(read(row, "stockQuantity", "stock", "quantity"), "Stock quantity"),
          status,
          isActive: !["false", "no", "0"].includes(read(row, "isActive", "active").toLowerCase()),
        };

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

        const existing = await Product.findOne({ sku }).select("_id").lean();
        await Product.findOneAndUpdate(
          { sku },
          { $set: payload, $setOnInsert: { moreImageURL: [], attributes: [] } },
          { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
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

module.exports = { importProducts };
