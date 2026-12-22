const Order = require("../model/orderModel");
const { isBaseCurrency } = require("./baseCurrency");
const Payment = require("../model/paymentModel");
const Coupon = require("../model/couponModel");
const User = require("../model/userModel");
const { creditWallet, restockOrderLines } = require("./orderRefund");
const { roundMoney } = require("./orderStatus");

// Gives back what checkout consumed for an order's discounts: one use of each
// applied coupon (a redeemed rewards voucher is a single-use coupon, so this
// makes it usable again) and the first-order offer when this was the buyer's
// only live order.
async function releaseDiscounts(order, session) {
  const ids = new Set((order.appliedCoupons || []).map((entry) => entry.coupon && String(entry.coupon)).filter(Boolean));
  if (order.coupon && !ids.size) ids.add(String(order.coupon));
  if (!ids.size) return;

  for (const id of ids) {
    await Coupon.updateOne({ _id: id, used: { $gt: 0 } }, { $inc: { used: -1 } }, { session });
  }

  if (!order.user) return;
  const firstOrderCoupon = await Coupon.exists({ _id: { $in: [...ids] }, isFirstOrder: true }).session(session);
  if (!firstOrderCoupon) return;
  const otherLiveOrder = await Order.exists({
    user: order.user, _id: { $ne: order._id }, status: { $nin: ["canceled", "cancelled"] },
  }).session(session);
  if (!otherLiveOrder) {
    await User.updateOne({ _id: order.user }, { $set: { firstOrderOfferUsed: false, hasPlacedFirstOrder: false } }, { session });
  }
}

// Cancels an order inside the caller's transaction. The status condition on the
// update means only one of several concurrent requests wins, so the restock,
// discount release and refund each happen once.
//
// Returns null when the order no longer matches `filter` + `fromStatuses`.
async function cancelOrderInSession({ filter, fromStatuses, reason, description }, session) {
  const order = await Order.findOneAndUpdate(
    { ...filter, status: { $in: fromStatuses } },
    {
      $set: { status: "canceled" },
      $push: {
        statusHistory: {
          status: "canceled", date: new Date(),
          ...(reason ? { reason } : {}), ...(description ? { description } : {}),
        },
      },
    },
    { new: true, runValidators: true, session }
  );
  if (!order) return null;

  await restockOrderLines(order.products, session);
  await releaseDiscounts(order, session);

  // Refund only a payment that was actually collected and not yet refunded.
  const paid = await Payment.findOne({ order: order._id, status: "success" }).session(session);
  let refunded = 0;
  let manualRefundRequired = false;
  if (paid) {
    const walletRefundPossible = Boolean(order.user) && isBaseCurrency(order.currency);
    if (walletRefundPossible) {
      const claimed = await Payment.updateOne(
        { _id: paid._id, status: "success" }, { $set: { status: "refunded" } }, { session }
      );
      if (claimed.modifiedCount) {
        refunded = roundMoney(order.totalPrice);
        await creditWallet({
          userId: order.user, amount: refunded, description: "Order Cancellation Refund", orderId: order._id,
        }, session);
      }
    } else {
      // Guest or foreign-currency payments must go back through the original provider.
      manualRefundRequired = true;
    }
  }

  return { order, refunded, manualRefundRequired };
}

module.exports = { cancelOrderInSession, releaseDiscounts };
