/**
 * Backfill missing Razorpay Payment records (guest and signed-in orders).
 * Skips canceled orders; the amount comes from the order total.
 *
 * Usage (dry run by default):
 *   MONGO_URI="mongodb+srv://..." node scripts/backfillGuestRazorPayments.js
 *   MONGO_URI="mongodb+srv://..." node scripts/backfillGuestRazorPayments.js --apply
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Payment = require('../model/paymentModel');
const Order = require('../model/orderModel');
const uuid = require('uuid');

const apply = process.argv.includes('--apply');

(async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('ERROR: MONGO_URI not set. Pass it as an env var:');
    console.error('  MONGO_URI="mongodb+srv://..." node scripts/backfillGuestRazorPayments.js [--apply]');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log(`Connected to database. Mode: ${apply ? 'APPLY' : 'DRY RUN (pass --apply to write)'}`);

  // Razorpay orders are only saved after payment; COD orders are never backfilled.
  const allRazorOrders = await Order.find({
    paymentMode: 'razorPay',
    status: { $nin: ['canceled', 'cancelled'] },
  }).select('_id orderId paymentMode user guestEmail totalPrice currency');

  let fixed = 0;
  let alreadyExist = 0;

  for (const order of allRazorOrders) {
    if (await Payment.exists({ order: order._id })) {
      alreadyExist++;
      continue;
    }

    const isGuest = !order.user;
    console.log(`  Order #${order.orderId} (${isGuest ? 'GUEST' : 'USER'}): payment of ${order.totalPrice} ${order.currency || 'INR'}`);
    if (apply) {
      await Payment.create({
        order: order._id,
        payment_id: `razorpay_backfill_${uuid.v4()}`,
        ...(order.user ? { user: order.user } : {}),
        status: 'success',
        paymentMode: 'razorPay',
        amount: Math.round(Number(order.totalPrice || 0) * 100) / 100,
        currency: order.currency || 'INR',
      });
    }
    fixed++;
  }

  console.log(`\nDone. ${apply ? 'Backfilled' : 'Would backfill'}: ${fixed} | Already had payment: ${alreadyExist} | Razorpay orders checked: ${allRazorOrders.length}`);

  await mongoose.disconnect();
  process.exit(0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
