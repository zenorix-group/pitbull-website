// Input validation for orders an admin creates by hand. Pure so it can be unit tested.

const PAYMENT_MODES = ["cashOnDelivery", "razorPay", "myWallet"];
const MAX_LINES = 100;
const MAX_UNITS = 1000;

class ManualOrderError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

const toNumber = (value) => (typeof value === "string" && value.trim() !== "" ? Number(value) : value);

function parseAttributes(input) {
  if (input == null) return {};
  const source = input instanceof Map ? Object.fromEntries(input) : input;
  if (typeof source !== "object" || Array.isArray(source)) throw new ManualOrderError("Product options are invalid.");
  const entries = Object.entries(source);
  if (entries.length > 25 || entries.some(([name, value]) =>
    !name || name.length > 100 || /[.$\0]/.test(name) || ["__proto__", "constructor", "prototype"].includes(name) ||
    typeof value !== "string" || !value || value.length > 250)) {
    throw new ManualOrderError("Product options are invalid.");
  }
  return Object.fromEntries(entries);
}

function parseManualOrderInput({ products, shipping = 0, paymentMode } = {}) {
  if (!Array.isArray(products) || products.length === 0) {
    throw new ManualOrderError("Please select at least one product");
  }
  if (products.length > MAX_LINES) throw new ManualOrderError(`Add at most ${MAX_LINES} products to one order.`);

  const lines = products.map((item) => {
    const productId = String(item?.productId ?? "").toLowerCase();
    if (!/^[a-f\d]{24}$/.test(productId)) throw new ManualOrderError("Select a valid product for every line.");
    const quantity = toNumber(item.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_UNITS) {
      throw new ManualOrderError(`Quantities must be whole numbers from 1 to ${MAX_UNITS}.`);
    }
    return { productId, quantity, attributes: parseAttributes(item.attributes) };
  });

  const shippingValue = toNumber(shipping ?? 0);
  if (typeof shippingValue !== "number" || !Number.isFinite(shippingValue) || shippingValue < 0 || shippingValue > 1000000) {
    throw new ManualOrderError("Shipping must be a non-negative amount.");
  }

  return {
    lines,
    shipping: Math.round(shippingValue * 100) / 100,
    paymentMode: PAYMENT_MODES.includes(paymentMode) ? paymentMode : "cashOnDelivery",
  };
}

module.exports = { parseManualOrderInput, ManualOrderError, PAYMENT_MODES };
