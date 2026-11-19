const Product = require("../../model/productModel");
const ExcelJS = require("exceljs");
const csv = require("csv");
const stringify = csv.stringify;

// Generating CSV for products (detailed export)
const generateProductCSV = async (req, res) => {
  const { startingDate, endingDate, status } = req.query;

  try {
    // Build filter
    const filter = {};
    if (status && status !== "all") {
      filter.status = status;
    }
    if (startingDate) {
      const date = new Date(startingDate);
      filter.createdAt = { $gte: date };
    }
    if (endingDate) {
      const date = new Date(endingDate);
      filter.createdAt = { ...filter.createdAt, $lte: date };
    }

    // Fetch all products with category populated
    const products = await Product.find(filter).populate("category", { name: 1 });

    const csvData = [];

    // Headers — detailed product fields
    const headers = [
      "Product ID",
      "SKU",
      "Name",
      "Category",
      "Short Description",
      "Status",
      "Price (INR)",
      "MRP / Strike Price (INR)",
      "Cost Price (INR)",
      "Offer (%)",
      "Stock Quantity",
      "GST (%)",
      "HSN Code",
      "Batch No",
      "Expiry Date",
      "Rating",
      "No. of Reviews",
      "Is Active",
      "Variants / Attributes",
      "Additional Images Count",
      "Created At",
      "Updated At",
    ];

    csvData.push(headers);

    products.forEach((product) => {
      // Flatten attributes into a readable string
      const attributesStr = (product.attributes || [])
        .map((attr) => `${attr.name || ""}:${attr.value || ""} (qty:${attr.quantity ?? 0})`)
        .join(" | ");

      const row = [
        product._id ? product._id.toString() : "",
        product.sku || "",
        product.name || "",
        product.category?.name || "",
        product.description || "",
        product.status || "",
        product.price ?? "",
        product.markup ?? "",
        product.costPrice ?? "",
        product.offer ?? "",
        product.stockQuantity ?? "",
        product.gstPercent ?? "",
        product.hsnCode || "",
        product.batchNo || "",
        product.expiryDate ? new Date(product.expiryDate).toISOString().split("T")[0] : "",
        product.rating ?? "",
        product.numberOfReviews ?? "",
        product.isActive ? "Yes" : "No",
        attributesStr,
        (product.moreImageURL || []).length,
        product.createdAt ? new Date(product.createdAt).toISOString().replace("T", " ").split(".")[0] : "",
        product.updatedAt ? new Date(product.updatedAt).toISOString().replace("T", " ").split(".")[0] : "",
      ];

      csvData.push(row);
    });

    // Set response headers
    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=products-export-${Date.now()}.csv`
    );

    stringify(csvData, { quoted: true }, (err, output) => {
      if (err) {
        return res.status(500).json({ error: "Failed to generate CSV" });
      }
      res.send(output);
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Generating Excel sheet for products (detailed export)
const generateProductExcel = async (req, res) => {
  const { startingDate, endingDate, status } = req.query;

  try {
    const filter = {};
    if (status && status !== "all") {
      filter.status = status;
    }
    if (startingDate) {
      const date = new Date(startingDate);
      filter.createdAt = { $gte: date };
    }
    if (endingDate) {
      const date = new Date(endingDate);
      filter.createdAt = { ...filter.createdAt, $lte: date };
    }

    const products = await Product.find(filter).populate("category", { name: 1 });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Products");

    worksheet.columns = [
      { header: "Product ID", key: "_id", width: 26 },
      { header: "SKU", key: "sku", width: 18 },
      { header: "Name", key: "name", width: 28 },
      { header: "Category", key: "category", width: 18 },
      { header: "Short Description", key: "description", width: 35 },
      { header: "Status", key: "status", width: 14 },
      { header: "Price (INR)", key: "price", width: 12 },
      { header: "MRP / Strike Price (INR)", key: "markup", width: 22 },
      { header: "Cost Price (INR)", key: "costPrice", width: 16 },
      { header: "Offer (%)", key: "offer", width: 12 },
      { header: "Stock Quantity", key: "stockQuantity", width: 14 },
      { header: "GST (%)", key: "gstPercent", width: 10 },
      { header: "HSN Code", key: "hsnCode", width: 14 },
      { header: "Batch No", key: "batchNo", width: 14 },
      { header: "Expiry Date", key: "expiryDate", width: 14 },
      { header: "Rating", key: "rating", width: 10 },
      { header: "No. of Reviews", key: "numberOfReviews", width: 14 },
      { header: "Is Active", key: "isActive", width: 10 },
      { header: "Variants / Attributes", key: "attributes", width: 40 },
      { header: "Additional Images Count", key: "imageCount", width: 22 },
      { header: "Created At", key: "createdAt", width: 22 },
      { header: "Updated At", key: "updatedAt", width: 22 },
    ];

    // Style header row
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2E8F0" },
    };

    products.forEach((product) => {
      const attributesStr = (product.attributes || [])
        .map((attr) => `${attr.name || ""}:${attr.value || ""} (qty:${attr.quantity ?? 0})`)
        .join(" | ");

      worksheet.addRow({
        _id: product._id ? product._id.toString() : "",
        sku: product.sku || "",
        name: product.name || "",
        category: product.category?.name || "",
        description: product.description || "",
        status: product.status || "",
        price: product.price ?? "",
        markup: product.markup ?? "",
        costPrice: product.costPrice ?? "",
        offer: product.offer ?? "",
        stockQuantity: product.stockQuantity ?? "",
        gstPercent: product.gstPercent ?? "",
        hsnCode: product.hsnCode || "",
        batchNo: product.batchNo || "",
        expiryDate: product.expiryDate
          ? new Date(product.expiryDate).toISOString().split("T")[0]
          : "",
        rating: product.rating ?? "",
        numberOfReviews: product.numberOfReviews ?? "",
        isActive: product.isActive ? "Yes" : "No",
        attributes: attributesStr,
        imageCount: (product.moreImageURL || []).length,
        createdAt: product.createdAt
          ? new Date(product.createdAt).toISOString().replace("T", " ").split(".")[0]
          : "",
        updatedAt: product.updatedAt
          ? new Date(product.updatedAt).toISOString().replace("T", " ").split(".")[0]
          : "",
      });
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=products-export-${Date.now()}.xlsx`
    );

    const buffer = await workbook.xlsx.writeBuffer();
    res.send(buffer);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

module.exports = {
  generateProductCSV,
  generateProductExcel,
};
