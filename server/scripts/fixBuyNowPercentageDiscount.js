// Corrects buy-now orders whose saved `discount` is the coupon's raw percentage
// (e.g. 10) instead of the rupee amount that was actually charged.
// The correct amount is derived from what the customer paid:
//   subTotal + shipping + exclusive tax - totalPrice
// Dry run by default; pass --apply to write changes.
require("dotenv").config({ path: __dirname + "/../.env" });
const mongoose = require("mongoose");
const Order = require("../model/orderModel");

const apply = process.argv.includes("--apply");

async function run() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error("MONGO_URI not defined in environment.");
    process.exit(1);
  }
  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB. Mode: ${apply ? "APPLY" : "DRY RUN"}`);

  const orders = await Order.find({ couponType: "percentage", discount: { $gt: 0 } });
  console.log(`Found ${orders.length} orders with a percentage coupon.`);

  let fixed = 0;
  for (const order of orders) {
    const tax = order.taxIncluded ? 0 : order.tax || 0;
    const charged = (order.subTotal || 0) + (order.shipping || 0) + tax - (order.totalPrice || 0);
    const correct = Math.round(charged * 100) / 100;
    if (correct <= 0 || Math.abs(order.discount - correct) < 0.01) continue;

    console.log(
      `Order #${order.orderId || order._id}: discount ${order.discount} -> ${correct} ` +
        `(subTotal=${order.subTotal}, shipping=${order.shipping}, totalPrice=${order.totalPrice})`
    );
    if (apply) {
      await Order.updateOne({ _id: order._id }, { $set: { discount: correct } });
    }
    fixed++;
  }

  console.log(`${apply ? "Updated" : "Would update"} ${fixed} orders.`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
