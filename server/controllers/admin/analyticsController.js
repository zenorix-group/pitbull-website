const ExcelJS = require("exceljs");
const mongoose = require("mongoose");
const Order = require("../../model/orderModel");
const Product = require("../../model/productModel");
const User = require("../../model/userModel");
const Category = require("../../model/categoryModel");

const day = 86400000;
const lowStockLevel = 5;
const rowsPerPage = 50;
const exportLimit = 10000;
const fulfilled = ["delivered", "return rejected"];
const openSales = ["pending", "processing", "shipped", "delivered", "return rejected"];
const orderCurrency = { $ifNull: ["$currency", "INR"] };
const stockUnits = { $ifNull: ["$stockQuantity", 0] };
const byDate = { $dateToString: { date: "$createdAt", format: "%Y-%m-%d", timezone: "UTC" } };
const aggregate = (model, stages) => model.aggregate(stages).option({ maxTimeMS: 12000, allowDiskUse: true });
const when = (condition, value = 1) => ({ $sum: { $cond: [condition, value, 0] } });
const fulfilledCondition = { $in: ["$status", fulfilled] };
const sumUnits = { $sum: "$products.quantity" };

function dayStart(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

function getRange(query) {
  const today = dayStart(new Date().toISOString().slice(0, 10));
  const end = query.to === undefined ? today : dayStart(query.to);
  const start = query.from === undefined && end ? new Date(end.getTime() - 29 * day) : dayStart(query.from);
  if (!start || !end || end < start || end > today || end - start >= 366 * day) {
    throw new RangeError("Choose a date range of up to 366 days ending today or earlier.");
  }
  return { $gte: start, $lt: new Date(end.getTime() + day) };
}

const salesTotals = {
  orders: { $sum: 1 },
  fulfilledOrders: when(fulfilledCondition),
  canceledOrders: when({ $eq: ["$status", "canceled"] }),
  returnedOrders: when({ $eq: ["$status", "returned"] }),
  fulfilledUnits: when(fulfilledCondition, sumUnits),
  fulfilledValue: when(fulfilledCondition, { $ifNull: ["$totalPrice", 0] }),
};

async function salesReport(range) {
  const [result] = await aggregate(Order, [
    { $match: { createdAt: range } },
    { $facet: {
      totals: [
        { $group: { _id: orderCurrency, ...salesTotals } },
        { $project: { _id: 0, currency: "$_id", orders: 1, fulfilledOrders: 1, canceledOrders: 1, returnedOrders: 1, fulfilledUnits: 1, fulfilledValue: 1 } },
        { $sort: { currency: 1 } },
      ],
      daily: [
        { $group: { _id: { date: byDate, currency: orderCurrency }, ...salesTotals } },
        { $project: { _id: 0, date: "$_id.date", currency: "$_id.currency", orders: 1, fulfilledOrders: 1, canceledOrders: 1, returnedOrders: 1, fulfilledUnits: 1, fulfilledValue: 1 } },
        { $sort: { date: 1, currency: 1 } },
      ],
      statuses: [
        { $group: { _id: "$status", orders: { $sum: 1 } } },
        { $project: { _id: 0, status: "$_id", orders: 1 } },
        { $sort: { orders: -1, status: 1 } },
      ],
      topProducts: [
        { $match: { status: { $in: fulfilled } } },
        { $unwind: "$products" },
        { $match: { "products.productId": { $ne: null } } },
        { $group: {
          _id: "$products.productId",
          units: { $sum: "$products.quantity" },
        } },
        { $sort: { units: -1, _id: 1 } },
        { $limit: 25 },
        { $lookup: { from: Product.collection.name, localField: "_id", foreignField: "_id", as: "item" } },
        { $project: { _id: 0, productId: { $toString: "$_id" }, name: { $ifNull: [{ $first: "$item.name" }, "Deleted product"] }, units: 1 } },
      ],
    } },
  ]);
  return result;
}

async function customerReport(range) {
  const [signups, purchases, registeredCustomers] = await Promise.all([
    aggregate(User, [
      { $match: { role: "user", createdAt: range } },
      { $group: { _id: byDate, signups: { $sum: 1 } } },
      { $project: { _id: 0, date: "$_id", signups: 1 } },
      { $sort: { date: 1 } },
    ]),
    aggregate(Order, [
      { $match: { createdAt: range, status: { $in: openSales } } },
      { $project: {
        registered: { $ne: [{ $ifNull: ["$user", null] }, null] },
        email: { $toLower: { $trim: { input: { $ifNull: ["$guestEmail", ""] } } } },
        user: 1,
      } },
      { $group: {
        _id: {
          type: { $cond: ["$registered", "Registered", { $cond: [{ $ne: ["$email", ""] }, "Guest", "Unidentified"] }] },
          key: { $cond: ["$registered", "$user", "$email"] },
        },
        orders: { $sum: 1 },
      } },
      { $group: {
        _id: "$_id.type",
        buyers: when({ $ne: ["$_id.type", "Unidentified"] }),
        repeatBuyers: when({ $and: [{ $ne: ["$_id.type", "Unidentified"] }, { $gt: ["$orders", 1] }] }),
        orders: { $sum: "$orders" },
      } },
      { $project: { _id: 0, segment: "$_id", buyers: 1, repeatBuyers: 1, orders: 1 } },
      { $sort: { segment: 1 } },
    ]),
    User.countDocuments({ role: "user", createdAt: { $lt: range.$lt } }).maxTimeMS(12000),
  ]);
  return { signups, purchases, registeredCustomers };
}

async function inventoryReport(query, exporting) {
  const stock = query.stock ?? "all";
  const page = Number(query.page ?? 1);
  const filters = {
    all: {},
    low: { stockQuantity: { $gt: 0, $lte: lowStockLevel } },
    out: { $or: [{ stockQuantity: { $lte: 0 } }, { stockQuantity: null }] },
    healthy: { stockQuantity: { $gt: lowStockLevel } },
  };
  if (typeof stock !== "string" || !Object.hasOwn(filters, stock) || !Number.isInteger(page) || page < 1 || page > 10000) {
    throw new RangeError("Choose a valid stock filter and page.");
  }
  const [summary, products] = await Promise.all([
    aggregate(Product, [
      { $group: {
        _id: { $ifNull: ["$currency", "INR"] },
        products: { $sum: 1 },
        units: { $sum: "$stockQuantity" },
        low: when({ $and: [{ $gt: ["$stockQuantity", 0] }, { $lte: ["$stockQuantity", lowStockLevel] }] }),
        out: when({ $lte: [stockUnits, 0] }),
        costValue: { $sum: { $multiply: [{ $ifNull: ["$costPrice", 0] }, stockUnits] } },
        uncosted: when({ $and: [{ $gt: ["$stockQuantity", 0] }, { $lte: [{ $ifNull: ["$costPrice", 0] }, 0] }] }),
      } },
      { $project: { _id: 0, currency: "$_id", products: 1, units: 1, low: 1, out: 1, costValue: 1, uncosted: 1 } },
      { $sort: { currency: 1 } },
    ]),
    aggregate(Product, [
      { $match: filters[stock] },
      { $sort: { stockQuantity: 1, _id: 1 } },
      { $skip: exporting ? 0 : (page - 1) * rowsPerPage },
      { $limit: exporting ? exportLimit + 1 : rowsPerPage },
      { $lookup: { from: Category.collection.name, localField: "category", foreignField: "_id", as: "group" } },
      { $project: {
        _id: 0, productId: { $toString: "$_id" }, sku: 1, name: 1, status: 1,
        category: { $ifNull: [{ $first: "$group.name" }, "Uncategorized"] },
        units: stockUnits, currency: { $ifNull: ["$currency", "INR"] }, costPrice: 1,
      } },
    ]),
  ]);
  if (exporting && products.length > exportLimit) throw new RangeError("This export exceeds 10,000 products. Select a narrower stock filter.");
  const count = summary.reduce((total, row) => total + ({ all: row.products, low: row.low, out: row.out, healthy: row.products - row.low - row.out })[stock], 0);
  return { summary, products, count, page, pageSize: rowsPerPage, lowStockLevel };
}

const sections = {
  sales: [
    ["Totals by currency", "totals", ["currency", "orders", "fulfilledOrders", "canceledOrders", "returnedOrders", "fulfilledUnits", "fulfilledValue"]],
    ["Daily sales", "daily", ["date", "currency", "orders", "fulfilledOrders", "canceledOrders", "returnedOrders", "fulfilledUnits", "fulfilledValue"]],
    ["Order status", "statuses", ["status", "orders"]],
    ["Top fulfilled products", "topProducts", ["productId", "name", "units"]],
  ],
  customers: [
    ["Signups", "signups", ["date", "signups"]],
    ["Buyer segments", "purchases", ["segment", "buyers", "repeatBuyers", "orders"]],
  ],
  inventory: [
    ["Stock totals", "summary", ["currency", "products", "units", "low", "out", "costValue", "uncosted"]],
    ["Stock levels", "products", ["productId", "sku", "name", "category", "status", "units", "currency", "costPrice"]],
  ],
};

async function exportReport(res, kind, data, range, stock) {
  const workbook = new ExcelJS.Workbook();
  const scope = workbook.addWorksheet("Report scope");
  scope.columns = [{ width: 24 }, { width: 78 }];
  scope.addRow(["Report", kind]);
  if (range) {
    scope.addRow(["From (UTC)", range.$gte.toISOString().slice(0, 10)]);
    scope.addRow(["Through (UTC)", new Date(range.$lt - day).toISOString().slice(0, 10)]);
  }
  if (kind === "sales") scope.addRow(["Fulfilled value", "Order total for delivered orders and orders whose return was rejected."]);
  if (kind === "customers") {
    scope.addRow(["Registered accounts", data.registeredCustomers]);
    scope.addRow(["Repeat buyer", "A registered account or guest email with multiple qualifying orders in this date range."]);
  }
  if (kind === "inventory") {
    scope.addRow(["Stock filter", stock || "all"]);
    scope.addRow(["Low stock threshold", data.lowStockLevel]);
  }
  for (const [title, key, fields] of sections[kind]) {
    const sheet = workbook.addWorksheet(title);
    sheet.columns = fields.map(field => ({
      header: field.replace(/([A-Z])/g, " $1").replace(/^./, first => first.toUpperCase()),
      key: field,
      width: ["name", "category", "productId"].includes(field) ? 35 : 20,
    }));
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    sheet.getRow(1).font = { bold: true };
    sheet.addRows(data[key]);
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return res.attachment(`pitbull-${kind}.xlsx`).send(buffer);
}

function getAnalytics(kind) {
  return async (req, res) => {
    try {
      res.set("Cache-Control", "no-store");
      if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({ error: "Connect the store database to view reports." });
      }
      const exporting = req.query.format === "xlsx";
      const range = kind === "inventory" ? null : getRange(req.query);
      const data = kind === "sales" ? await salesReport(range)
        : kind === "customers" ? await customerReport(range) : await inventoryReport(req.query, exporting);
      if (exporting) return await exportReport(res, kind, data, range, req.query.stock);
      return res.json(data);
    } catch (error) {
      if (error instanceof RangeError) return res.status(400).json({ error: error.message });
      console.error(`Could not build ${kind} report:`, error.message);
      return res.status(503).json({ error: "The report is temporarily unavailable." });
    }
  };
}

module.exports = { getAnalytics };
