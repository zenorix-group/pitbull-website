// Creates missing success Payment records for prepaid orders (Razorpay / wallet).
// Skips canceled orders and cash-on-delivery orders, whose money may never have
// been collected. The amount comes from the order total.
// Dry run by default; pass --apply to write changes.
require('dotenv').config({ path: __dirname + '/../.env' });
const mongoose = require('mongoose');
const Payment = require('../model/paymentModel');
const Order = require('../model/orderModel');
const uuid = require('uuid');

const apply = process.argv.includes('--apply');

(async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI not set.');
    process.exit(1);
  }
  await mongoose.connect(uri);
  console.log(`Connected. Mode: ${apply ? 'APPLY' : 'DRY RUN (pass --apply to write)'}`);

  const orders = await Order.find({
    paymentMode: { $in: ['razorPay', 'myWallet'] },
    status: { $nin: ['canceled', 'cancelled'] },
  }).select('_id orderId paymentMode user totalPrice currency');

  let fixed = 0;
  for (const order of orders) {
    if (await Payment.exists({ order: order._id })) continue;
    const prefix = order.paymentMode === 'razorPay' ? 'razorpay_backfill_' : 'wallet_backfill_';
    console.log(`Order #${order.orderId}: create ${order.paymentMode} payment of ${order.totalPrice} ${order.currency || 'AED'}`);
    if (apply) {
      await Payment.create({
        order: order._id,
        payment_id: prefix + uuid.v4(),
        ...(order.user ? { user: order.user } : {}),
        status: 'success',
        paymentMode: order.paymentMode,
        amount: Math.round(Number(order.totalPrice || 0) * 100) / 100,
        currency: order.currency || 'AED',
      });
    }
    fixed++;
  }

  console.log(`${apply ? 'Created' : 'Would create'} ${fixed} payments (checked ${orders.length} prepaid orders).`);
  await mongoose.disconnect();
  process.exit(0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
