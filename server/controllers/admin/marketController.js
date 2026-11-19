const Setting = require("../../model/settingModel");
const { CheckoutError, MARKET_SETTING, currencies, readMarkets, validateMarkets } = require("../../util/storeMarkets");
const { shiprocketQuoteConfigured } = require("../../util/shiprocket");

async function getMarketSettings(_req, res) {
  try {
    return res.json({ markets: await readMarkets(), currencies, shiprocketReady: shiprocketQuoteConfigured() });
  } catch (error) {
    console.error("Could not load market settings:", error.message);
    return res.status(503).json({ error: "Market settings are unavailable." });
  }
}

async function saveMarketSettings(req, res) {
  try {
    const markets = validateMarkets(req.body.markets);
    if (markets.some(market => market.shippingMethod === "shiprocket") && !shiprocketQuoteConfigured()) {
      throw new CheckoutError("Configure Shiprocket credentials, pickup PIN and item weight before enabling live rates.");
    }
    await Setting.updateOne({ key: MARKET_SETTING }, { $set: { value: markets } }, { upsert: true });
    return res.json({ markets, currencies, shiprocketReady: shiprocketQuoteConfigured() });
  } catch (error) {
    if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
    console.error("Could not save market settings:", error.message);
    return res.status(503).json({ error: "Unable to save market settings." });
  }
}

module.exports = { getMarketSettings, saveMarketSettings };
