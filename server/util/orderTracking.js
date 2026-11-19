const { CheckoutError } = require("./storeMarkets");

function orderFilter(id) {
  if (/^[a-f\d]{24}$/i.test(id)) return { _id: id };
  if (/^\d{1,12}$/.test(id)) return { orderId: Number(id) };
  throw new CheckoutError("Order not found.", 404);
}

function trackingEmail(value) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new CheckoutError("Enter the email address used at checkout.", 400);
  }
  return email;
}

function verifyTrackingEmail(order, email) {
  const checkoutEmail = order?.guestEmail || order?.address?.email;
  if (String(checkoutEmail || "").trim().toLowerCase() !== email) {
    throw new CheckoutError("No order matched that number and email.", 404);
  }
}

module.exports = { orderFilter, trackingEmail, verifyTrackingEmail };
