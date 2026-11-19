const mongoose = require("mongoose");
const { CheckoutError, readMarkets, publicMarkets } = require("../../util/storeMarkets");
const { quoteCheckout, serializeQuote } = require("../../util/checkoutQuote");

function available(res) {
  res.set("Cache-Control", "no-store");
  if (mongoose.connection.readyState === 1) return true;
  res.status(503).json({ error: "Checkout is temporarily unavailable." });
  return false;
}

async function getMarkets(_req, res) {
  if (!available(res)) return;
  try {
    return res.json({ markets: publicMarkets(await readMarkets()) });
  } catch (error) {
    console.error("Could not load checkout markets:", error.message);
    return res.status(503).json({ error: "Delivery countries are temporarily unavailable." });
  }
}

async function getCheckoutQuote(req, res) {
  if (!available(res)) return;
  try {
    const quote = await quoteCheckout(req.body || {}, req.user);
    return res.json({ quote: serializeQuote(quote) });
  } catch (error) {
    if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
    console.error("Could not quote checkout:", error.message);
    return res.status(503).json({ error: "Could not calculate your order total. Please try again." });
  }
}

module.exports = { getMarkets, getCheckoutQuote };
