const crypto = require("node:crypto");
const { BASE_CURRENCY, isBaseCurrency } = require("./baseCurrency");
const Razorpay = require("razorpay");
const mongoose = require("mongoose");
const PendingOrder = require("../model/pendingOrderModel");
const Order = require("../model/orderModel");
const Payment = require("../model/paymentModel");
const Product = require("../model/productModel");
const Coupon = require("../model/couponModel");
const User = require("../model/userModel");
const Cart = require("../model/cartModel");
const ManagerOrder = require("../model/managerOrderModel");
const Wallet = require("../model/walletModel");
const Counter = require("../model/counterModel");
const Address = require("../model/addressModel");
const { CheckoutError } = require("./storeMarkets");
const { quoteCheckout, serializeQuote, checkoutCartVersion } = require("./checkoutQuote");
const { sendOrderPlacedMail, sendAdminOrderNotification } = require("./mailFunction");
const { generateInvoicePDF } = require("../controllers/Common/invoicePDFGenFunctions");
const { recoveryForPayment, markRecovered } = require("./cartRecovery");
const transactionResult = require("./transactionResult");
const { roundMoney } = require("./orderStatus");
const { paidAfterQuoteExpired, refundableAmount } = require("./checkoutRefundRules");

// A captured payment that can never become an order (stock or coupon ran out,
// the quote expired, or the amount differs). These are refunded automatically.
class UnfulfillableError extends CheckoutError {
  constructor(reason) {
    super(`${reason.charAt(0).toUpperCase()}${reason.slice(1)}.`, 409);
    this.reason = reason;
  }
}

// The payment was refunded instead of turning into an order. Final: webhooks
// acknowledge it so the provider stops retrying.
class PaymentRefundedError extends CheckoutError {
  constructor(reason, reference) {
    super(`We could not complete this order (${reason}) so your payment has been refunded in full. ` +
      `Refunds usually reach your account in 5-7 working days. Reference: ${reference}`, 409);
    this.refunded = true;
  }
}

function gateway() {
  const key = process.env.RAZORPAY_KEY_ID || process.env.KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET || process.env.KEY_SECRET;
  if (!key || !secret) throw new CheckoutError("Online payment is temporarily unavailable.", 503);
  return { key, secret, client: new Razorpay({ key_id: key, key_secret: secret }) };
}

function validSignature(secret, message, signature) {
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = crypto.createHmac("sha256", secret).update(message).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

const text = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
function deliveryAddress(input, quote) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new CheckoutError("Enter a delivery address.");
  const address = {
    firstName: text(input.firstName, 100), lastName: text(input.lastName, 100),
    address: text(input.address, 400), city: text(input.city, 150), country: quote.country, pinCode: quote.postalCode,
    regionState: text(input.regionState, 150), companyName: text(input.companyName, 150),
    email: text(input.email, 254).toLowerCase(), phoneNumber: text(input.phoneNumber, 30),
  };
  if (!address.firstName || !address.lastName || !address.address || !address.city ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email) || !/^\+?[\d ()-]{7,25}$/.test(address.phoneNumber)) {
    throw new CheckoutError("Enter your delivery name, street, city, email and phone number.");
  }
  return address;
}

// Places an order with no online payment. It stays "pending" until staff confirm it.
// accountId only files the order under that customer: pricing, coupons and the
// guest contact details are the same as for any other checkout.
async function placeOfflineOrder(input, accountId = null) {
  const quote = await quoteCheckout(input, null);
  if (input.expectedAmount !== quote.total || input.expectedCurrency !== quote.currency ||
    (quote.carrier && input.expectedCourierId !== quote.carrier.courierId)) {
    throw new CheckoutError("The order total has changed. Check the new total and place the order again.", 409);
  }
  const address = deliveryAddress(input.address, quote);
  const recovery = await recoveryForPayment(input.recoveryKey, input.recoveryToken, null, address.email, quote).catch(() => null);
  const order = await transactionResult(async session => {
    const placed = await createFulfillmentOrder({
      quote, address, notes: text(input.notes, 1500), paymentMode: "cashOnDelivery",
    }, session);
    await Payment.create([{
      order: placed._id, status: "pending", paymentMode: "cashOnDelivery",
      amount: quote.total / 100, currency: quote.currency,
    }], { session });
    if (accountId) await Order.updateOne({ _id: placed._id }, { $set: { user: accountId } }, { session });
    return placed;
  });
  markRecovered(recovery?._id).catch(error => console.error("Could not close cart reminder:", error.code || error.name));
  // Staff hear about it now; the customer is emailed when staff confirm the order.
  if (process.env.ADMIN_NOTIFICATION_EMAIL) {
    sendAdminOrderNotification(process.env.ADMIN_NOTIFICATION_EMAIL, purchaseDetails(order, quote))
      .catch(error => console.error("Admin order mail failed:", error.message));
  }
  return { order, quote: serializeQuote(quote) };
}

async function beginPayment(input, user) {
  const quote = await quoteCheckout(input, user);
  if (input.expectedAmount !== quote.total || input.expectedCurrency !== quote.currency ||
    (quote.carrier && input.expectedCourierId !== quote.carrier.courierId)) {
    throw new CheckoutError("The order total has changed. Refresh your quote before paying.", 409);
  }
  if (quote.total <= 0) throw new CheckoutError("This order requires manual checkout. Contact us to place it.");
  const address = deliveryAddress(input.address, quote);
  const recovery = await recoveryForPayment(input.recoveryKey, input.recoveryToken, user, address.email, quote).catch(error => {
    console.error("Could not link cart recovery to checkout:", error.code || error.name);
    return null;
  });
  if (recovery) quote.recoveryId = recovery._id;
  const { key, client } = gateway();
  const order = await client.orders.create({
    amount: quote.total, currency: quote.currency, receipt: crypto.randomBytes(16).toString("hex"), partial_payment: false,
  });
  if (order.amount !== quote.total || order.currency !== quote.currency || !order.id) {
    throw new CheckoutError("The payment provider did not accept this order total.", 502);
  }
  await PendingOrder.create({
    razorpay_order_id: order.id, isGuest: !user, user: user?._id, quote, recoveryId: quote.recoveryId,
    payload: {
      address, notes: text(input.notes, 1500), guestEmail: user ? undefined : address.email,
      items: quote.lines.map(({ productId, quantity, attributes }) => ({ productId, quantity, attributes })),
    },
  });
  return { key, order: { id: order.id, amount: order.amount, currency: order.currency }, quote: serializeQuote(quote) };
}

function confirmCaptured(quote, payment, orderId) {
  if (payment.status !== "captured") throw new CheckoutError("Payment capture is still pending. Check again in a moment.", 409);
  if (!payment.id || payment.order_id !== orderId || Number(payment.amount_refunded || 0) > 0) {
    throw new CheckoutError("The captured payment does not match the saved checkout.", 409);
  }
  if (payment.amount !== quote.total || payment.currency !== quote.currency) {
    throw new UnfulfillableError("the amount paid did not match the order total");
  }
}

const REFUND_LOCK_MS = 5 * 60 * 1000;

// Refunds a captured payment that cannot become an order, at most once.
// The PendingOrder status is the idempotency record: open -> refunding -> refunded.
// Provider or database failures leave it retryable (refund_failed or a stale
// refunding claim), and re-reading the payment's refunded amount before calling
// the provider stops a retry from refunding twice.
async function refundAndReject(pending, payment, reason) {
  const reference = pending.razorpay_order_id;
  const now = new Date();
  const claimed = await PendingOrder.findOneAndUpdate({
    _id: pending._id, completedOrder: null,
    $and: [
      { $or: [{ capturedPaymentId: null }, { capturedPaymentId: payment.id }] },
      { $or: [
        { status: { $in: [null, "open", "refund_failed"] } },
        { status: "refunding", refundClaimedAt: { $lt: new Date(now.getTime() - REFUND_LOCK_MS) } },
      ] },
    ],
  }, {
    $set: {
      status: "refunding", refundClaimedAt: now, refundReason: reason, capturedPaymentId: payment.id,
      checkoutIssue: `Refunding automatically: ${reason}`,
    },
  }, { new: true });

  if (!claimed) {
    const latest = await PendingOrder.findById(pending._id).lean();
    if (latest?.status === "refunded") throw new PaymentRefundedError(latest.refundReason || reason, reference);
    if (latest?.completedOrder) throw new CheckoutError("This checkout was completed. Refresh your orders.", 409);
    if (latest?.capturedPaymentId && latest.capturedPaymentId !== payment.id) {
      throw new CheckoutError("This checkout already has a different captured payment.", 409);
    }
    // Another request holds a fresh claim. Fail transiently so a webhook retries.
    throw new Error(`Refund already in progress for ${reference}`);
  }

  try {
    const { client } = gateway();
    const current = await client.payments.fetch(payment.id);
    const amount = refundableAmount(current);
    let refundId = null;
    if (amount > 0) {
      const refund = await client.payments.refund(payment.id, {
        amount, speed: "normal", notes: { reason: reason.slice(0, 200), razorpay_order_id: reference },
      });
      refundId = refund?.id || null;
    }
    await PendingOrder.updateOne({ _id: pending._id, status: "refunding" }, {
      $set: {
        status: "refunded", refundId, refundAmount: amount, refundedAt: new Date(),
        checkoutIssue: `Payment refunded automatically: ${reason}`,
      },
    });
    console.warn("Captured checkout refunded automatically:", reference, reason);
  } catch (error) {
    await PendingOrder.updateOne({ _id: pending._id, status: "refunding" }, {
      $set: { status: "refund_failed", checkoutIssue: `Automatic refund failed (${reason}). Retry, or refund in Razorpay.` },
    }).catch(() => {});
    console.error("Automatic refund failed:", reference, error.message || error.error?.description);
    // Not a CheckoutError: callers answer 5xx so the webhook is retried.
    throw new Error(`Automatic refund failed for ${reference}`);
  }
  throw new PaymentRefundedError(reason, reference);
}

async function takeStock(lines, session) {
  const products = new Map();
  for (const line of lines) {
    let product = products.get(line.productId);
    if (!product) {
      product = await Product.findById(line.productId).session(session);
      if (!product || product.isActive === false || !["published", "low quantity"].includes(product.status)) {
        throw new UnfulfillableError(`${line.name} is no longer available`);
      }
      products.set(line.productId, product);
    }
    if (product.stockQuantity < line.quantity) throw new UnfulfillableError(`${line.name} sold out`);
    product.stockQuantity -= line.quantity;
    // A saved quote can omit empty attributes for products without variants.
    for (const [name, value] of Object.entries(line.attributes ?? {})) {
      const option = product.attributes.find(attribute => attribute.name === name && attribute.value === value);
      if (!option || (Number.isFinite(option.quantity) && option.quantity < line.quantity)) {
        throw new UnfulfillableError(`${line.name} (${name}: ${value}) sold out`);
      }
      if (Number.isFinite(option.quantity)) option.quantity -= line.quantity;
    }
  }
  for (const product of products.values()) {
    product.status = product.stockQuantity === 0 ? "out of stock" : product.stockQuantity <= 5 ? "low quantity" : "published";
    await product.save({ session, validateModifiedOnly: true });
  }
  return products;
}

async function redeemCoupons(quote, userId, session) {
  const firstOrder = quote.appliedCoupons.some(coupon => coupon.isFirstOrder);
  if (firstOrder) {
    const buyer = userId && await User.findById(userId).session(session);
    const existingOrder = buyer && await Order.exists({ user: userId, status: { $ne: "canceled" } }).session(session);
    if (!buyer || buyer.hasPlacedFirstOrder || buyer.firstOrderOfferUsed || existingOrder) {
      throw new UnfulfillableError("the first-order discount has already been used");
    }
  }
  if (userId) {
    await User.updateOne({ _id: userId }, { $set: { hasPlacedFirstOrder: true, ...(firstOrder && { firstOrderOfferUsed: true }) } }, { session });
  }
  for (const coupon of quote.appliedCoupons) {
    const result = await Coupon.updateOne({
      _id: coupon.coupon,
      rewardOwner: { $in: userId ? [null, userId] : [null] },
      $or: [{ maximumUses: null }, { maximumUses: { $lte: 0 } }, { $expr: { $lt: [{ $ifNull: ["$used", 0] }, "$maximumUses"] } }],
    }, { $inc: { used: 1 } }, { session });
    if (!result.matchedCount) throw new UnfulfillableError(`discount code ${coupon.code} is no longer available`);
  }
}

async function clearUnchangedCart(quote, user, session) {
  if (!quote.cartId || !quote.cartVersion) return;
  const cart = await Cart.findOne({ _id: quote.cartId, user }).session(session).lean();
  if (cart && checkoutCartVersion(cart) === quote.cartVersion) await Cart.deleteOne({ _id: cart._id }, { session });
}

async function createFulfillmentOrder({ quote, address, notes, buyer, paymentMode }, session) {
  const products = await takeStock(quote.lines, session);
  await redeemCoupons(quote, buyer, session);
  const [order] = await Order.create([{
    user: buyer, guestEmail: !buyer ? address.email : undefined,
    guestPhone: !buyer ? address.phoneNumber : undefined,
    address: address, notes: notes,
    products: quote.lines.map(line => ({
      productId: line.productId, quantity: line.quantity, attributes: line.attributes,
      price: line.unit / 100, totalPrice: line.lineTotal / 100, markup: line.markup / 100,
      discount: line.discount / 100, appliedCouponCode: line.appliedCouponCode,
    })),
    subTotal: quote.subtotal / 100, shipping: quote.shipping / 100, tax: quote.tax / 100,
    taxIncluded: quote.taxIncluded, taxRate: quote.taxRate, totalPrice: quote.total / 100,
    currency: quote.currency, marketCountry: quote.country, exchangeRate: quote.exchangeRate,
    ...(quote.carrier && {
      shipment: {
        provider: quote.carrier.provider, courierId: quote.carrier.courierId, carrier: quote.carrier.carrier,
        estimatedDays: quote.carrier.estimatedDays,
      },
      ...(quote.carrier.estimatedDays && { deliveryDate: new Date(Date.now() + quote.carrier.estimatedDays * 86400000) }),
    }),
    totalQuantity: quote.lines.reduce((sum, line) => sum + line.quantity, 0), discount: quote.discount / 100,
    appliedCoupons: quote.appliedCoupons.map(coupon => ({ ...coupon, discount: coupon.discount / 100 })),
    couponCode: quote.appliedCoupons.map(coupon => coupon.code).join(", "),
    paymentMode, statusHistory: [{ status: "pending" }],
  }], { session });
  const managerOrders = quote.lines.filter(line => products.get(line.productId).managerId).map(line => ({
    managerId: products.get(line.productId).managerId, productId: line.productId, productName: line.name,
    quantity: line.quantity, price: line.unit / 100, totalPrice: line.lineTotal / 100, currency: quote.currency,
  }));
  if (managerOrders.length) await ManagerOrder.insertMany(managerOrders, { session });
  return order;
}

async function finalizePayment(pending, payment) {
  const quote = pending.quote;
  if (!quote) throw new CheckoutError("This checkout predates payment verification. Contact store support.", 409);
  if (pending.status === "refunded") throw new PaymentRefundedError(pending.refundReason || "the order could not be placed", pending.razorpay_order_id);
  try {
    confirmCaptured(quote, payment, pending.razorpay_order_id);
  } catch (error) {
    if (error instanceof UnfulfillableError && !pending.completedOrder) return refundAndReject(pending, payment, error.reason);
    throw error;
  }
  // A payment made long after the quote could honour old prices, stock or coupons.
  if (!pending.completedOrder && paidAfterQuoteExpired(pending.createdAt, payment.created_at)) {
    return refundAndReject(pending, payment, "the checkout expired before payment was made");
  }
  // Keep the captured payment available to staff even if order completion needs attention.
  const recorded = await PendingOrder.updateOne({
    _id: pending._id, $or: [{ capturedPaymentId: null }, { capturedPaymentId: payment.id }],
  }, { $set: { capturedPaymentId: payment.id } });
  if (!recorded.matchedCount) throw new CheckoutError("This checkout already has a different captured payment.", 409);

  try {
    const result = await transactionResult(async session => {
      const current = await PendingOrder.findById(pending._id).session(session);
      if (!current) throw new CheckoutError("Checkout record not found.", 404);
      if (current.completedOrder) {
        const order = await Order.findById(current.completedOrder).session(session);
        if (!order) throw new CheckoutError("This order is no longer available. Contact store support.", 409);
        return { order, created: false };
      }
      if (["refunding", "refunded"].includes(current.status)) {
        throw new PaymentRefundedError(current.refundReason || "the order could not be placed", pending.razorpay_order_id);
      }
      // Write this record first so callbacks and webhooks for the same payment serialize.
      await PendingOrder.updateOne({ _id: current._id }, { $unset: { checkoutIssue: 1 }, $set: { capturedPaymentId: payment.id } }, { session });
      const order = await createFulfillmentOrder({
        quote, address: current.payload.address, notes: current.payload.notes, buyer: current.user, paymentMode: "razorPay",
      }, session);
      await Payment.create([{
        order: order._id, user: current.user, razorpay_order_id: pending.razorpay_order_id,
        payment_id: payment.id, status: "success", paymentMode: "razorPay",
        amount: quote.total / 100, currency: quote.currency,
      }], { session });
      await clearUnchangedCart(quote, current.user, session);
      await PendingOrder.updateOne({ _id: current._id }, { $set: { completedOrder: order._id }, $unset: { checkoutIssue: 1 } }, { session });
      return { order, created: true };
    });
    markRecovered(quote.recoveryId).catch(error => console.error("Could not close cart reminder:", error.code || error.name));
    if (result.created) notifyPurchase(result.order, quote).catch(error => console.error("Checkout mail failed:", error.message));
    return { order: result.order, quote: serializeQuote(quote) };
  } catch (error) {
    if (error instanceof PaymentRefundedError) throw error;
    if (error instanceof UnfulfillableError) return refundAndReject(pending, payment, error.reason);
    const message = error instanceof CheckoutError ? error.message : "Order completion failed. Retry confirmation.";
    await PendingOrder.updateOne({ _id: pending._id, completedOrder: null }, { $set: { checkoutIssue: message } });
    console.error("Captured checkout needs attention:", pending.razorpay_order_id, error.message);
    throw new CheckoutError(`Payment was received. Order confirmation needs attention. Reference: ${pending.razorpay_order_id}`, 409);
  }
}

function purchaseDetails(order, quote) {
  const { address } = order;
  return {
    customerName: `${address.firstName} ${address.lastName}`, orderNumber: order.publicId || order.orderId,
    totalPrice: order.totalPrice, currency: order.currency,
    products: quote.lines.map(line => ({ name: line.name, quantity: line.quantity, price: line.unit / 100 })),
    address: [address.address, address.city, address.regionState, address.pinCode, address.country].filter(Boolean).join(", "),
  };
}

async function notifyPurchase(order, quote) {
  const { address } = order;
  const details = purchaseDetails(order, quote);
  const invoice = await generateInvoicePDF({
    ...order.toObject(),
    products: quote.lines.map(line => ({ name: line.name, quantity: line.quantity, price: line.unit / 100 })),
  }).catch(error => { console.error("Checkout invoice failed:", error.message); return null; });
  const attachments = invoice ? [{ filename: `invoice_${order.publicId || order.orderId}.pdf`, content: invoice }] : [];
  await Promise.all([
    sendOrderPlacedMail(address.email, details, attachments),
    process.env.ADMIN_NOTIFICATION_EMAIL && sendAdminOrderNotification(process.env.ADMIN_NOTIFICATION_EMAIL, details),
  ]);
}

async function checkoutByGatewayId(orderId) {
  return PendingOrder.findOne({ razorpay_order_id: orderId }).select("+quote");
}

async function confirmBrowserPayment(input, user) {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = input;
  if (typeof orderId !== "string" || !/^order_[a-z0-9]+$/i.test(orderId) ||
    typeof paymentId !== "string" || !/^pay_[a-z0-9]+$/i.test(paymentId)) {
    throw new CheckoutError("Payment reference is invalid.");
  }
  const { client, secret } = gateway();
  if (!validSignature(secret, `${orderId}|${paymentId}`, signature)) throw new CheckoutError("Payment signature is invalid.");
  const pending = await checkoutByGatewayId(orderId);
  if (!pending || (user ? String(pending.user) !== String(user._id) : !pending.isGuest)) {
    throw new CheckoutError("Checkout record not found.", 404);
  }
  return finalizePayment(pending, await client.payments.fetch(paymentId));
}

async function retryCapturedCheckout(id) {
  const pending = await PendingOrder.findById(id).select("+quote");
  if (!pending) throw new CheckoutError("Checkout record not found.", 404);
  if (!pending.quote) throw new CheckoutError("This older checkout requires manual payment reconciliation.", 409);
  const { client } = gateway();
  if (pending.capturedPaymentId) return finalizePayment(pending, await client.payments.fetch(pending.capturedPaymentId));
  const payments = await client.orders.fetchPayments(pending.razorpay_order_id);
  const captured = payments.items?.find(payment => payment.status === "captured");
  if (!captured) throw new CheckoutError("No captured payment was found for this checkout.", 409);
  return finalizePayment(pending, captured);
}

async function payWithWallet(input, user, productId) {
  if (!user || !mongoose.isValidObjectId(input.address)) throw new CheckoutError("Choose a saved delivery address.");
  const saved = await Address.findOne({ _id: input.address, user: user._id }).lean();
  if (!saved) throw new CheckoutError("Choose an address from your account.", 404);
  if (!["united arab emirates", "uae", "ae"].includes(String(saved.country || "").trim().toLowerCase())) {
    throw new CheckoutError("The store wallet is available for delivery in the UAE. Use Razorpay for other orders.");
  }
  const quote = await quoteCheckout({
    country: "AE", postalCode: saved.pinCode, mode: productId ? "buy-now" : "cart",
    items: productId ? [{ productId, quantity: Number(input.quantity), attributes: input.attributes }] : undefined,
    couponCodes: productId && input.couponCode ? [input.couponCode] : [],
  }, user);
  if (!isBaseCurrency(quote.currency)) throw new CheckoutError("This market uses a different currency. Select Razorpay.");
  const address = deliveryAddress({ ...saved, email: saved.email || user.email, phoneNumber: saved.phoneNumber || user.phoneNumber }, quote);
  const amount = roundMoney(quote.total / 100);
  const order = await transactionResult(async session => {
    const debit = await Wallet.updateOne(
      { user: user._id, balance: { $gte: amount } }, { $inc: { balance: -amount } }, { session }
    );
    if (!debit.matchedCount) throw new CheckoutError("There is insufficient wallet balance.");
    const placed = await createFulfillmentOrder({
      quote, address, buyer: user._id, notes: text(input.notes, 1500), paymentMode: "myWallet",
    }, session);
    // The legacy wallet writer uses count+1 as its published number. Skip that slot.
    const counter = await Counter.findOneAndUpdate(
      { model: "Wallet" },
      [{ $set: { field: "transaction_id", count: { $add: [{ $ifNull: ["$count", 1000] }, 2] } } }],
      { upsert: true, new: true, session, setDefaultsOnInsert: false },
    );
    await Wallet.updateOne({ user: user._id }, { $push: { transactions: {
      transaction_id: counter.count, amount, type: "debit", description: "Product Ordered", order: placed._id,
    } } }, { session });
    await Payment.create([{
      order: placed._id, user: user._id, payment_id: `wallet_${crypto.randomUUID()}`,
      status: "success", paymentMode: "myWallet", amount, currency: BASE_CURRENCY,
    }], { session });
    await clearUnchangedCart(quote, user._id, session);
    return placed;
  });
  notifyPurchase(order, quote).catch(error => console.error("Checkout mail failed:", error.message));
  return { order, quote: serializeQuote(quote) };
}

module.exports = {
  placeOfflineOrder, beginPayment, confirmBrowserPayment, checkoutByGatewayId, finalizePayment, retryCapturedCheckout,
  validSignature, payWithWallet, PaymentRefundedError, UnfulfillableError,
};
