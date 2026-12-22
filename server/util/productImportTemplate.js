const ExcelJS = require("exceljs");
const {
  COLUMNS, STATUSES, TECHNICAL_LABELS, FEATURE_POINT_COUNT, FAQ_COUNT,
} = require("../constants/productImportColumns");

const LAST_ROW = 1001; // header + the 1,000 products one import accepts

// Shown after the editable columns in an export. The importer ignores them.
const REFERENCE_COLUMNS = [
  ["Offer % (calculated)", (product) => product.offer],
  ["Rating (read only)", (product) => product.rating],
  ["Reviews (read only)", (product) => product.numberOfReviews],
  ["Created At (read only)", (product) => product.createdAt?.toISOString().slice(0, 10)],
  ["Updated At (read only)", (product) => product.updatedAt?.toISOString().slice(0, 10)],
];

const attributeValues = (product, names) => (product.attributes || [])
  .filter((attribute) => names.includes(String(attribute?.name || "").trim().toLowerCase()))
  .map((attribute) => (attribute.hex ? `${attribute.value} ${attribute.hex}` : attribute.value))
  .join(", ");

// A saved product as sheet cells, keyed by column header.
const productToRow = (product) => {
  const row = {
    "Product ID": String(product._id),
    SKU: product.sku,
    Name: product.name,
    Category: product.category?.name,
    Description: product.description,
    Price: product.price,
    "Stock Quantity": product.stockQuantity,
    "Image URL": product.imageURL,
    "More Image URLs": (product.moreImageURL || []).join(" | "),
    Status: product.status,
    MRP: product.markup,
    "Cost Price": product.costPrice,
    "Shipping Weight Grams": product.shippingWeightGrams,
    "Long Description": product.longDescription,
    "All Features": (product.features || []).join(" | "),
    "Colour Options": attributeValues(product, ["colour", "color"]),
    "Size Options": attributeValues(product, ["size", "sizes"]),
    "Safety Badges": (product.safetyBadges || []).join(", "),
    Application: (product.application || []).join(", "),
    Industries: (product.industries || []).join(", "),
    "HSN Code": product.hsnCode,
    "GST Percent": product.gstPercent,
    "Batch No": product.batchNo,
    "Expiry Date": product.expiryDate?.toISOString().slice(0, 10),
    "Is Active": product.isActive === false ? "No" : "Yes",
  };
  Object.entries(TECHNICAL_LABELS).forEach(([key, [label]]) => { row[label] = product.technicalOverview?.[key]; });
  (product.featurePoints || []).slice(0, FEATURE_POINT_COUNT).forEach((point, index) => {
    row[`Feature ${index + 1} Title`] = point.title;
    row[`Feature ${index + 1} Detail`] = point.value;
  });
  (product.faqs || []).forEach((faq, index) => {
    row[`FAQ ${index + 1} Question`] = faq.question;
    row[`FAQ ${index + 1} Answer`] = faq.answer;
  });
  return row;
};

// The products sheet must stay first: the importer reads the first worksheet.
// With products it is the export, already filled in; without them, the blank template.
const buildProductImportTemplate = (categoryNames, products = []) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Products", { views: [{ state: "frozen", xSplit: 3, ySplit: 1 }] });
  const guide = workbook.addWorksheet("Field guide");
  const lists = workbook.addWorksheet("Lists", { state: "hidden" });

  // Products with more FAQs than the template get extra columns, so none are lost.
  const faqCount = Math.max(FAQ_COUNT, ...products.map((product) => product.faqs?.length || 0));
  const columns = [...COLUMNS];
  const afterFaqs = columns.findIndex((item) => item.header === `FAQ ${FAQ_COUNT} Answer`) + 1;
  columns.splice(afterFaqs, 0, ...Array.from({ length: faqCount - FAQ_COUNT }, (_, index) => [
    { header: `FAQ ${FAQ_COUNT + index + 1} Question` },
    { header: `FAQ ${FAQ_COUNT + index + 1} Answer` },
  ]).flat());
  if (products.length) columns.push(...REFERENCE_COLUMNS.map(([header]) => ({ header })));

  sheet.columns = columns.map(({ header, text }) => ({
    header,
    width: Math.max(18, header.length + 4),
    style: text ? { numFmt: "@" } : {},
  }));
  columns.forEach(({ required }, index) => {
    const cell = sheet.getRow(1).getCell(index + 1);
    cell.font = { bold: true, color: { argb: "FF10140B" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: required ? "FFA3FF12" : "FFE5E7EB" } };
  });

  products.forEach((product, index) => {
    const values = productToRow(product);
    REFERENCE_COLUMNS.forEach(([header, read]) => { values[header] = read(product); });
    columns.forEach(({ header }, column) => {
      const value = values[header];
      if (value !== undefined && value !== null && value !== "") sheet.getCell(index + 2, column + 1).value = value;
    });
  });

  categoryNames.forEach((name, index) => { lists.getCell(index + 1, 1).value = name; });
  STATUSES.forEach((status, index) => { lists.getCell(index + 1, 2).value = status; });

  const dropdowns = { Status: `Lists!$B$1:$B$${STATUSES.length}` };
  if (categoryNames.length) dropdowns.Category = `Lists!$A$1:$A$${categoryNames.length}`;
  Object.entries(dropdowns).forEach(([header, formula]) => {
    const column = columns.findIndex((item) => item.header === header) + 1;
    for (let row = 2; row <= Math.max(LAST_ROW, products.length + 1); row += 1) {
      sheet.getCell(row, column).dataValidation = { type: "list", allowBlank: true, formulae: [formula], showErrorMessage: true };
    }
  });

  guide.columns = [
    { header: "Column", width: 26 },
    { header: "Required", width: 12 },
    { header: "What to enter", width: 90 },
    { header: "Example", width: 60 },
  ];
  COLUMNS.forEach(({ header, required, help, example }) => guide.addRow([header, required ? "Yes" : "No", help, example]));
  guide.addRow([]);
  guide.addRow(["Categories", "", categoryNames.join(", ") || "Add a category in the admin panel first."]);
  guide.getRow(1).font = { bold: true };
  guide.getColumn(3).alignment = { wrapText: true, vertical: "top" };

  return workbook;
};

module.exports = { buildProductImportTemplate };
