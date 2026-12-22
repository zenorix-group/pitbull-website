// The currency catalogue prices are stored in. Orders placed before the switch from AED carry "AED"
// with the same amounts, so both count as the store's base currency.
const BASE_CURRENCY = "EUR";
const LEGACY_BASE_CURRENCY = "AED";
const isBaseCurrency = (currency) => !currency || currency === BASE_CURRENCY || currency === LEGACY_BASE_CURRENCY;

module.exports = { BASE_CURRENCY, LEGACY_BASE_CURRENCY, isBaseCurrency };
