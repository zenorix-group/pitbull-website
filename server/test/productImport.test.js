const test = require("node:test");
const assert = require("node:assert");
const ExcelJS = require("exceljs");
const Product = require("../model/productModel");
const Category = require("../model/categoryModel");
const { COLUMNS } = require("../constants/productImportColumns");
const { buildProductImportTemplate } = require("../util/productImportTemplate");
const { importProducts } = require("../controllers/admin/productImportController");

const query = (result) => ({ select: () => ({ lean: async () => result }) });

// Fill the downloaded template, upload it back and capture what would be saved.
const roundTrip = async (t, cells, existing = null) => {
  const template = buildProductImportTemplate(["Safety Shoes"]);
  const sheet = template.worksheets[0];
  Object.entries(cells).forEach(([header, value]) => {
    sheet.getCell(2, COLUMNS.findIndex((column) => column.header === header) + 1).value = value;
  });
  const buffer = Buffer.from(await template.xlsx.writeBuffer());

  const saved = [];
  t.mock.method(Category, "findOne", () => query({ _id: "6b125a0367833d93cc0499d2" }));
  t.mock.method(Product, "findOne", () => query(existing));
  t.mock.method(Product, "findOneAndUpdate", async (_filter, update) => { saved.push(update); });

  let body;
  const res = { status: () => res, json: (value) => { body = value; return res; } };
  await importProducts({ file: { originalname: "products.xlsx", buffer } }, res);
  return { body, saved };
};

const required = {
  SKU: "PB-1", Name: "Shoe", Category: "Safety Shoes", Description: "Short", Price: 300,
  "Stock Quantity": 5, "Image URL": "https://example.com/a.jpg",
};

test("every template column is saved", async (t) => {
  const cells = Object.fromEntries(COLUMNS.map((column) => [column.header, column.example]));
  const { body, saved } = await roundTrip(t, cells);
  assert.deepStrictEqual(body.errors, []);
  assert.strictEqual(body.created, 1);

  const set = saved[0].$set;
  assert.strictEqual(set.moreImageURL.length, 2);
  assert.strictEqual(set["technicalOverview.sizeRange"], "EU 38-46");
  assert.strictEqual(set.featurePoints.length, 4);
  assert.deepStrictEqual(set.features, ["Composite toe cap", "Anti-static sole", "Metal-free build"]);
  assert.deepStrictEqual(set.attributes.filter((a) => a.name === "Colour").map((a) => a.hex), ["#111111", "#2b3340"]);
  assert.strictEqual(set.faqs.length, 5);
  assert.strictEqual(set.attributes.length, 7);
  assert.deepStrictEqual(set.safetyBadges, ["S3", "SRC"]);
  assert.deepStrictEqual(set.industries, ["Construction", "Logistics"]);
  assert.strictEqual(set.offer, 25);
  assert.deepStrictEqual(saved[0].$setOnInsert, {});
});

test("blank optional cells leave an existing product alone", async (t) => {
  const { saved } = await roundTrip(t, required, { _id: "x", attributes: [] });
  const set = saved[0].$set;
  for (const key of ["status", "faqs", "featurePoints", "features", "attributes", "moreImageURL", "safetyBadges"]) {
    assert.ok(!(key in set), key);
  }
});

test("new colours keep the existing sizes", async (t) => {
  const { saved } = await roundTrip(t, { ...required, "Colour Options": "Red" }, {
    _id: "x", attributes: [{ name: "Size", value: "40" }, { name: "Colour", value: "Black" }],
  });
  assert.deepStrictEqual(saved[0].$set.attributes.map((item) => item.value), ["40", "Red"]);
});

test("an unknown safety badge skips the row", async (t) => {
  const { body, saved } = await roundTrip(t, { ...required, "Safety Badges": "S9" });
  assert.strictEqual(saved.length, 0);
  assert.match(body.errors[0].error, /S9/);
});

const saved = {
  _id: "6b125acc8c48f9b0251edcf2",
  name: "INDUSTRIAL SAFETY SHOES",
  category: { name: "Safety Shoes" },
  description: "Better performance",
  price: 2999,
  markup: 0,
  stockQuantity: 12,
  imageURL: "uploads/cover.jpg",
  moreImageURL: ["uploads/side.jpg", "uploads/sole.jpg"],
  status: "published",
  isActive: false,
  attributes: [{ name: "Size", value: "40", quantity: 7, isHighlight: false, imageIndex: 2 }],
  safetyBadges: ["OLD"],
  technicalOverview: { midsole: "Steel" },
  expiryDate: new Date("2028-12-31"),
  faqs: Array.from({ length: 7 }, (_, index) => ({ question: `Q${index}`, answer: `A${index}` })),
};

for (const extension of ["xlsx", "csv"]) {
  test(`an edited ${extension} export updates the same product`, async (t) => {
    const workbook = buildProductImportTemplate(["Safety Shoes"], [saved]);
    const sheet = workbook.worksheets[0];
    const headers = sheet.getRow(1).values;
    sheet.getCell(2, headers.indexOf("Price")).value = 2500;
    const buffer = Buffer.from(extension === "csv"
      ? await workbook.csv.writeBuffer({ sheetName: "Products" })
      : await workbook.xlsx.writeBuffer());

    const writes = [];
    t.mock.method(Category, "findOne", () => query({ _id: "6b125a0367833d93cc0499d2" }));
    t.mock.method(Product, "findOne", () => query(saved));
    t.mock.method(Product, "findOneAndUpdate", async (...args) => { writes.push(args); });
    let body;
    const res = { status: () => res, json: (value) => { body = value; return res; } };
    await importProducts({ file: { originalname: `export.${extension}`, buffer } }, res);

    assert.deepStrictEqual(body.errors, []);
    assert.strictEqual(body.updated, 1);
    const [filter, { $set }, options] = writes[0];
    assert.deepStrictEqual(filter, { _id: saved._id });
    assert.strictEqual(options.upsert, false);
    assert.ok(!("sku" in $set));
    assert.strictEqual($set.price, 2500);
    assert.strictEqual($set.isActive, false);
    assert.strictEqual($set.faqs.length, 7);
    assert.deepStrictEqual($set.attributes, saved.attributes);
    assert.deepStrictEqual($set.moreImageURL, saved.moreImageURL);
    assert.strictEqual($set.expiryDate.toISOString().slice(0, 10), "2028-12-31");
  });
}
