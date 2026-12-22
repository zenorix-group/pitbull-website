// Columns of the bulk import sheet: one for every field on the single product page.
// Headers are matched ignoring case, spaces and punctuation.
const { PRODUCT_TECHNICAL_OVERVIEW_KEYS } = require("./productTechnicalOverview");

const SAFETY_BADGES = ["S3", "S1P", "WRU", "SRC", "HRO", "ESD", "CI", "HI"];
const APPLICATIONS = ["Light", "Medium", "Heavy"];
const INDUSTRIES = [
  "Assembly", "Automotive", "Catering", "Chemical", "Cleaning", "Construction", "Food & beverages",
  "Industry", "Logistics", "Medical", "Mining", "Oil & Gas", "Tactical", "Uniform",
];
const STATUSES = ["draft", "published", "out of stock", "low quantity", "unpublished"];
const FEATURE_POINT_COUNT = 4;
const FAQ_COUNT = 5;

const TECHNICAL_LABELS = {
  safetyStandard: ["Safety Standard", "EN ISO 20345:2022"],
  toeProtection: ["Toe Protection", "Composite toe cap - 200 J"],
  midsole: ["Midsole", "Kevlar layer"],
  construction: ["Construction", "100% non-metallic"],
  outsole: ["Outsole", "PU + nitrile sole"],
  referenceWeight: ["Reference Weight", "470 g"],
  sizeRange: ["Size Range", "EU 38-46"],
};

const column = (header, help, example, extra = {}) => ({ header, help, example, ...extra });

const COLUMNS = [
  column("Product ID", "Filled in by Export. Do not edit it. Leave blank for a new product.", "", { text: true }),
  column("SKU", "Unique product code. Needed for a new product; an existing SKU updates that product.", "PB-SAF-001", { required: true, text: true }),
  column("Name", "Product title.", "Industrial Safety Shoes", { required: true }),
  column("Category", "Pick from the list.", "Safety Shoes", { required: true }),
  column("Description", "Short description, up to 125 characters.", "Lightweight S3 safety shoe", { required: true }),
  column("Price", "Selling price.", "299", { required: true }),
  column("Stock Quantity", "Units in stock.", "50", { required: true }),
  column("Image URL", "Cover image link or stored image path.", "https://example.com/cover.jpg", { required: true }),
  column("More Image URLs", "Gallery image links, separated by | (replaces the current gallery).", "https://example.com/side.jpg | https://example.com/sole.jpg"),
  column("Status", "Pick from the list. Blank: new products are drafts, existing ones keep their status.", "published"),
  column("MRP", "Strike price. The offer % is worked out from this and Price.", "399"),
  column("Cost Price", "Your cost per unit.", "180"),
  column("Shipping Weight Grams", "Whole grams per unit, 1 to 100000.", "900"),
  column("Long Description", "Detailed description.", "Built for long shifts on site."),
  ...PRODUCT_TECHNICAL_OVERVIEW_KEYS.filter((key) => TECHNICAL_LABELS[key]).map((key) => column(TECHNICAL_LABELS[key][0], "Shown in the technical overview.", TECHNICAL_LABELS[key][1])),
  ...Array.from({ length: FEATURE_POINT_COUNT }, (_, index) => [
    column(`Feature ${index + 1} Title`, "Short label, up to 40 characters.", ["Protection", "Comfort", "Durability", "Slip resistance"][index]),
    column(`Feature ${index + 1} Detail`, "Benefit, up to 160 characters.", "Composite toe cap + penetration barrier"),
  ]).flat(),
  column("All Features", "The product page's full features list. One feature per item, separated by | (replaces the current list, up to 40).", "Composite toe cap | Anti-static sole | Metal-free build"),
  column("Colour Options", "Separate with commas. Add a swatch colour after the name as a hex code (optional).", "Black #111111, Navy / Graphite #2b3340"),
  column("Size Options", "Separate with commas.", "38, 39, 40, 41, 42", { text: true }),
  column("Safety Badges", `Separate with commas. Allowed: ${SAFETY_BADGES.join(", ")}.`, "S3, SRC"),
  column("Application", `Separate with commas. Allowed: ${APPLICATIONS.join(", ")}.`, "Medium, Heavy"),
  column("Industries", `Separate with commas. Allowed: ${INDUSTRIES.join(", ")}.`, "Construction, Logistics"),
  ...Array.from({ length: FAQ_COUNT }, (_, index) => [
    column(`FAQ ${index + 1} Question`, "A question needs its answer too.", "Is it waterproof?"),
    column(`FAQ ${index + 1} Answer`, "Answer to the question.", "It is water resistant."),
  ]).flat(),
  column("HSN Code", "Tax classification code.", "6403", { text: true }),
  column("GST Percent", "0 to 100.", "5"),
  column("Batch No", "Batch number.", "B-2026-01", { text: true }),
  column("Expiry Date", "YYYY-MM-DD.", "2028-12-31"),
  column("Is Active", "Yes or No. Blank leaves it as it is (new products are active).", "Yes"),
];

module.exports = { COLUMNS, SAFETY_BADGES, APPLICATIONS, INDUSTRIES, STATUSES, FEATURE_POINT_COUNT, FAQ_COUNT, TECHNICAL_LABELS };
