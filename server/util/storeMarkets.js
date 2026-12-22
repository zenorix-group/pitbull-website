const Setting = require("../model/settingModel");
const { BASE_CURRENCY, LEGACY_BASE_CURRENCY } = require("./baseCurrency");
const { getShippingCharge } = require("../utils/shippingCharges");

const MARKET_SETTING = "store_markets";
const currencies = ["INR", "AED", "EUR", "GBP", "USD"];
const regions = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
const defaultMarket = {
  country: "AE", currency: BASE_CURRENCY, exchangeRate: 1,
  shippingMethod: "flat", shippingPrice: 0, freeShippingAt: null,
  taxRate: 0, taxMode: "exclusive", taxOnShipping: false, postalRequired: false,
};

class CheckoutError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function countryCode(value) {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!/^[A-Z]{2}$/.test(code) || !regions.of(code) || ["ZZ", "EU", "UN", "XA", "XB", "QO"].includes(code)) {
    throw new CheckoutError("Choose a valid delivery country.");
  }
  return code;
}

function validNumber(value, min, max) {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function validateMarkets(markets) {
  if (!Array.isArray(markets) || !markets.length || markets.length > 60) {
    throw new CheckoutError("Configure between 1 and 60 delivery markets.");
  }
  const seen = new Set();
  return markets.map((market) => {
    if (!market || typeof market !== "object" || Array.isArray(market)) throw new CheckoutError("Invalid market.");
    const country = countryCode(market.country);
    if (seen.has(country)) throw new CheckoutError(`Only one market per country is allowed (${country}).`);
    seen.add(country);
    const { currency, exchangeRate, shippingMethod, shippingPrice, freeShippingAt, taxRate, taxMode, taxOnShipping, postalRequired } = market;
    if (!currencies.includes(currency) || !validNumber(exchangeRate, 0.000001, 1000) || (currency === BASE_CURRENCY && exchangeRate !== 1)) {
      throw new CheckoutError(`Choose a supported currency and valid exchange rate from EUR for ${country}.`);
    }
    if (!["flat", "india-postcode", "shiprocket"].includes(shippingMethod) ||
      (shippingMethod !== "flat" && (country !== "IN" || currency !== "INR" || postalRequired !== true))) {
      throw new CheckoutError("India postcode and Shiprocket shipping require India, INR and a required postal code.");
    }
    if (shippingMethod === "flat" && (!validNumber(shippingPrice, 0, 1000000) ||
      (freeShippingAt !== null && !validNumber(freeShippingAt, 0.01, 1000000)))) {
      throw new CheckoutError(`Enter valid shipping prices and a positive free-shipping threshold for ${country}.`);
    }
    if (!validNumber(taxRate, 0, 100) || !["inclusive", "exclusive"].includes(taxMode) ||
      typeof taxOnShipping !== "boolean" || typeof postalRequired !== "boolean") {
      throw new CheckoutError(`Check the tax and postal settings for ${country}.`);
    }
    return {
      country, currency, exchangeRate, shippingMethod,
      shippingPrice: shippingMethod === "flat" ? shippingPrice : 0,
      freeShippingAt: shippingMethod === "flat" ? freeShippingAt : null,
      taxRate, taxMode, taxOnShipping, postalRequired,
    };
  });
}

async function readMarkets() {
  const setting = await Setting.findOne({ key: MARKET_SETTING }).lean();
  // Markets saved while AED was the base currency: an AED market at rate 1 is now the base (EUR) market.
  const normalise = (market) => (market && market.currency === LEGACY_BASE_CURRENCY && market.exchangeRate === 1
    ? { ...market, currency: BASE_CURRENCY }
    : market && market.currency === BASE_CURRENCY ? { ...market, exchangeRate: 1 } : market);
  return setting ? validateMarkets(Array.isArray(setting.value) ? setting.value.map(normalise) : setting.value) : [{ ...defaultMarket }];
}

function cleanPostalCode(value, market) {
  if (value != null && !["string", "number"].includes(typeof value)) {
    throw new CheckoutError("Enter a valid delivery postal code.");
  }
  const postalCode = String(value ?? "").trim();
  if ((market.postalRequired && !postalCode) || (postalCode && !/^[\p{L}\d][\p{L}\d -]{0,19}$/u.test(postalCode))) {
    throw new CheckoutError("Enter a valid delivery postal code.");
  }
  if (market.country === "IN" && postalCode && !/^[1-9]\d{5}$/.test(postalCode)) {
    throw new CheckoutError("Enter a valid six-digit Indian PIN code.");
  }
  return postalCode;
}

const toMinor = (value) => Math.round(value * 100);

function deliveryTotals(market, postalCode, subtotal, discount, carrierRate) {
  // Free-shipping thresholds are judged on what the customer pays for goods,
  // i.e. the subtotal after discounts.
  const merchandise = Math.max(0, subtotal - (discount || 0));
  const shipping = carrierRate ?? (market.shippingMethod === "india-postcode"
    ? toMinor(getShippingCharge(postalCode, merchandise / 100))
    : market.freeShippingAt != null && merchandise >= toMinor(market.freeShippingAt)
      ? 0 : toMinor(market.shippingPrice));
  const taxBase = subtotal - discount + (market.taxOnShipping ? shipping : 0);
  const taxIncluded = market.taxMode === "inclusive";
  const tax = Math.round(taxBase * market.taxRate / (100 + (taxIncluded ? market.taxRate : 0)));
  return { shipping, tax, taxIncluded, total: subtotal - discount + shipping + (taxIncluded ? 0 : tax) };
}

function publicMarkets(markets) {
  return markets.map(({ country, currency, postalRequired }) => ({
    country, name: regions.of(country), currency, postalRequired,
  }));
}

module.exports = {
  CheckoutError, MARKET_SETTING, currencies, countryCode, validateMarkets, readMarkets,
  cleanPostalCode, toMinor, deliveryTotals, publicMarkets,
};
