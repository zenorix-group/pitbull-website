const mongoose = require("mongoose");
const { CheckoutError } = require("../../util/storeMarkets");
const {
  placeOfflineOrder, confirmBrowserPayment, checkoutByGatewayId, finalizePayment, validSignature, payWithWallet,
} = require("../../util/razorpayCheckout");

function paymentHandler(action) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      if (mongoose.connection.readyState !== 1) throw new CheckoutError("Checkout is temporarily unavailable.", 503);
      return res.json(await action(req.body || {}, req.user, req.params?.id));
    } catch (error) {
      if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
      console.error("Checkout payment failed:", error.message || error.error?.description || "Payment provider unavailable");
      return res.status(503).json({ error: "The payment service could not respond. Please try again." });
    }
  };
}

// Online payment is switched off. Confirmation and the webhook stay so that
// payments started before the change still turn into orders.
const placeOrder = paymentHandler((input, user) => placeOfflineOrder(input, user?.role === "user" ? user._id : null));
const confirmCheckoutPayment = paymentHandler(confirmBrowserPayment);
const retiredCheckout = (_req, res) => res.status(410).json({ error: "Refresh checkout to use the current payment flow." });
const walletCheckout = paymentHandler((input, user, product) => {
  if (input.paymentMode !== "myWallet") throw new CheckoutError("Refresh checkout to use the current payment flow.", 410);
  return payWithWallet(input, user, product);
});

async function razorpayWebhook(req, res) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return res.sendStatus(503);
  if (!Buffer.isBuffer(req.rawBody) || !validSignature(secret, req.rawBody, req.get("x-razorpay-signature"))) {
    return res.sendStatus(400);
  }
  if (!["payment.captured", "order.paid"].includes(req.body.event)) return res.sendStatus(200);
  const payment = req.body.payload?.payment?.entity;
  if (typeof payment?.order_id !== "string") return res.sendStatus(400);
  try {
    const pending = await checkoutByGatewayId(payment.order_id);
    if (pending?.quote) await finalizePayment(pending, payment);
    else if (pending) console.warn("Legacy checkout needs manual reconciliation:", payment.order_id);
    return res.sendStatus(200);
  } catch (error) {
    // The payment was refunded because it could not become an order. That is
    // final, so acknowledge it and stop Razorpay retrying. Anything else (for
    // example the database or the provider being unreachable) is retried.
    if (error.refunded) return res.sendStatus(200);
    console.error("Captured payment webhook needs retry:", payment.order_id, error.message);
    return res.sendStatus(503);
  }
}

module.exports = { placeOrder, confirmCheckoutPayment, razorpayWebhook, retiredCheckout, walletCheckout };
