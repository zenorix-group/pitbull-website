// Recomputes totalPrice for legacy orders (saved before markets/tax existed,
// i.e. without taxRate) as subTotal - discount + shipping + exclusive tax.
// Orders from the current checkout carry taxRate and are never touched.
// Dry run by default; pass --apply to write changes.
require("dotenv").config({ path: __dirname + "/../.env" });
const mongoose = require("mongoose");
const Order = require("../model/orderModel");

const apply = process.argv.includes("--apply");
const round = (value) => Math.round((Number(value) || 0) * 100) / 100;

async function fixOrders() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error("MONGO_URI not defined in environment.");
    process.exit(1);
  }
  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB. Mode: ${apply ? "APPLY" : "DRY RUN (pass --apply to write)"}`);

  const orders = await Order.find({ discount: { $gt: 0 }, taxRate: null });
  console.log(`Found ${orders.length} legacy orders (no taxRate) with discount > 0.`);

  let updatedCount = 0;
  for (const order of orders) {
    const tax = order.taxIncluded ? 0 : order.tax || 0;
    const correctTotal = round(Math.max(0, (order.subTotal || 0) - (order.discount || 0) + (order.shipping || 0) + tax));
    if (Math.abs(order.totalPrice - correctTotal) > 0.01) {
      console.log(`Order #${order.orderId || order._id}: totalPrice ${order.totalPrice} -> ${correctTotal}`);
      if (apply) await Order.updateOne({ _id: order._id, taxRate: null }, { $set: { totalPrice: correctTotal } });
      updatedCount++;
    }
  }

  console.log(`${apply ? "Updated" : "Would update"} ${updatedCount} orders.`);
  await mongoose.disconnect();
}

fixOrders().catch((err) => {
  console.error("Error fixing orders:", err);
  process.exit(1);
});
