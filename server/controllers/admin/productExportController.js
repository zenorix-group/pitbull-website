const Product = require("../../model/productModel");
const ExcelJS = require("exceljs");
const Category = require("../../model/categoryModel");
const { buildProductImportTemplate } = require("../../util/productImportTemplate");

// Both formats have the same columns as the bulk import, so an export can be
// edited and imported again.
const buildExport = async ({ startingDate, endingDate, status }) => {
  const filter = {};
  if (status && status !== "all") {
    filter.status = status;
  }
  if (startingDate) {
    filter.createdAt = { $gte: new Date(startingDate) };
  }
  if (endingDate) {
    filter.createdAt = { ...filter.createdAt, $lte: new Date(endingDate) };
  }

  const products = await Product.find(filter).populate("category", { name: 1 });
  const categories = await Category.find({}).select("name").sort({ name: 1 }).lean();
  return buildProductImportTemplate(categories.map((category) => category.name), products);
};

const generateProductCSV = async (req, res) => {
  try {
    const workbook = await buildExport(req.query);
    const buffer = await workbook.csv.writeBuffer({ sheetName: "Products" });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename=products-export-${Date.now()}.csv`);
    // The byte order mark makes Excel read the file as UTF-8.
    res.send(Buffer.concat([Buffer.from("\uFEFF"), Buffer.from(buffer)]));
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const generateProductExcel = async (req, res) => {
  try {
    const workbook = await buildExport(req.query);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename=products-export-${Date.now()}.xlsx`);
    res.send(await workbook.xlsx.writeBuffer());
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

module.exports = {
  generateProductCSV,
  generateProductExcel,
};
