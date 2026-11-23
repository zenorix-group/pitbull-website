const PRODUCT_TECHNICAL_OVERVIEW_KEYS = [
  "safetyStandard",
  "toeProtection",
  "midsole",
  "construction",
  "outsole",
  "referenceWeight",
  "sizeRange",
  "technicalImageURL",
];

const normalizeTechnicalOverview = (value) => {
  const source = value && typeof value === "object" ? value : {};
  return Object.fromEntries(PRODUCT_TECHNICAL_OVERVIEW_KEYS.map((key) => [key, typeof source[key] === "string" ? source[key].trim() : ""]));
};

module.exports = { PRODUCT_TECHNICAL_OVERVIEW_KEYS, normalizeTechnicalOverview };
