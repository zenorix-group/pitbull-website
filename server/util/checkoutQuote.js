const Cart = require("../model/cartModel");
const crypto = require("node:crypto");
const Coupon = require("../model/couponModel");
const Order = require("../model/orderModel");
const Product = require("../model/productModel");
const { isCouponAvailable, couponMatchesBuyer } = require("./couponAvailability");
const { CheckoutError, countryCode, readMarkets, cleanPostalCode, toMinor, deliveryTotals } = require("./storeMarkets");
const { quoteShiprocket } = require("./shiprocket");

const sellable = ["published", "low quantity"];
const objectId = /^[a-f\d]{24}$/i;
const maxLines = 100;
const maxUnits = 1000;

function checkoutCartVersion(cart) {
  return crypto.createHash("sha256").update(JSON.stringify([
    (cart.items || []).map(item => {
      const attributes = item.attributes instanceof Map ? Object.fromEntries(item.attributes) : (item.attributes || {});
      return [String(item.product), item.quantity, Object.entries(attributes).sort(([left], [right]) => left.localeCompare(right))];
    }),
    (cart.appliedCoupons || []).map(item => item.code),
  ])).digest("hex");
}

function parseLine(item) {
  const productId = String(item?.productId ?? item?.product ?? "").toLowerCase();
  const quantity = item?.quantity;
  const input = item?.attributes ?? {};
  if (!objectId.test(productId) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > maxUnits ||
    !input || typeof input !== "object" || Array.isArray(input)) {
    throw new CheckoutError("The cart contains an invalid product or quantity.");
  }
  const attributes = input instanceof Map ? Object.fromEntries(input) : input;
  const entries = Object.entries(attributes).sort(([left], [right]) => left.localeCompare(right));
  if (entries.length > 25 || entries.some(([name, value]) =>
    !name || name.length > 100 || /[.$\0]/.test(name) ||
    ["__proto__", "constructor", "prototype"].includes(name) ||
    typeof value !== "string" || !value || value.length > 250
  )) throw new CheckoutError("The cart contains invalid product options.");
  return { productId, quantity, attributes: Object.fromEntries(entries) };
}

async function catalogLines(items, exchangeRate) {
  if (!Array.isArray(items) || !items.length || items.length > maxLines) {
    throw new CheckoutError("Add 1 to 100 items before checking out.");
  }
  const merged = new Map();
  for (const input of items) {
    const item = parseLine(input);
    const key = JSON.stringify([item.productId, item.attributes]);
    if (merged.has(key)) merged.get(key).quantity += item.quantity;
    else merged.set(key, item);
  }
  const lines = [...merged.values()];
  const ids = [...new Set(lines.map(({ productId }) => productId))];
  const catalog = await Product.find({ _id: { $in: ids }, status: { $in: sellable }, isActive: { $ne: false } })
    .select("name imageURL price markup attributes stockQuantity managerId shippingWeightGrams").lean();
  const products = new Map(catalog.map(product => [String(product._id), product]));
  const stock = new Map();
  const optionStock = new Map();

  return lines.map(item => {
    const product = products.get(item.productId);
    if (!product) throw new CheckoutError("A product in your cart is no longer available.", 409);
    const used = (stock.get(item.productId) || 0) + item.quantity;
    if (used > Number(product.stockQuantity || 0) || used > maxUnits) {
      throw new CheckoutError(`There is insufficient stock for ${product.name}.`, 409);
    }
    stock.set(item.productId, used);
    const options = (product.attributes || []).filter(attribute => attribute.name && attribute.value);
    const tracked = new Set(options.filter(option => Number.isFinite(option.quantity)).map(option => option.name));
    for (const name of tracked) {
      if (!Object.hasOwn(item.attributes, name)) throw new CheckoutError(`Select ${name} for ${product.name}.`);
    }
    for (const [name, value] of Object.entries(item.attributes)) {
      const option = options.find(candidate => candidate.name === name && candidate.value === value);
      if (!option) throw new CheckoutError(`An option for ${product.name} is no longer available.`, 409);
      if (!Number.isFinite(option.quantity)) continue;
      const key = JSON.stringify([item.productId, name, value]);
      const optionUsed = (optionStock.get(key) || 0) + item.quantity;
      if (optionUsed > option.quantity) throw new CheckoutError(`There is insufficient stock for ${product.name} (${name}: ${value}).`, 409);
      optionStock.set(key, optionUsed);
    }
    const baseUnit = toMinor(product.price);
    const unit = Math.round(baseUnit * exchangeRate);
    if (!Number.isSafeInteger(baseUnit) || baseUnit < 0 || !Number.isSafeInteger(unit * item.quantity)) {
      throw new CheckoutError(`Pricing for ${product.name} is unavailable.`, 409);
    }
    return {
      ...item, name: product.name, imageURL: product.imageURL, managerId: product.managerId,
      shippingWeightGrams: product.shippingWeightGrams,
      baseLineTotal: baseUnit * item.quantity, unit, lineTotal: unit * item.quantity, discount: 0,
      markup: Math.round(toMinor(product.markup || 0) * exchangeRate),
    };
  });
}

function applyDiscount(lines, amount, code) {
  const remaining = lines.map(line => line.lineTotal - line.discount);
  const total = remaining.reduce((sum, value) => sum + value, 0);
  const discount = Math.min(Math.max(amount, 0), total);
  if (!discount) return 0;
  // Allocate in minor units so line discounts add up to the exact quoted total.
  const allocations = remaining.map((value, index) => {
    const exact = value / total * discount;
    return { index, value: Math.floor(exact), fractional: exact - Math.floor(exact) };
  });
  const leftover = discount - allocations.reduce((sum, entry) => sum + entry.value, 0);
  allocations.sort((left, right) => right.fractional - left.fractional || left.index - right.index);
  for (let index = 0; index < leftover; index += 1) allocations[index].value += 1;
  for (const allocation of allocations) {
    if (allocation.value > 0) {
      const line = lines[allocation.index];
      line.discount += allocation.value;
      line.appliedCouponCode = code;
    }
  }
  return discount;
}

// One store coupon per order. Rewards vouchers (coupons owned by a customer,
// bought with points) may be combined with it.
function assertCouponStacking(codes, byCode) {
  const storeCoupons = codes.filter(code => byCode.has(code) && !byCode.get(code).rewardOwner);
  if (storeCoupons.length > 1) {
    throw new CheckoutError(`Only one discount code can be used per order. Remove ${storeCoupons.slice(1).join(", ")} to continue.`, 409);
  }
}

async function priceCoupons(lines, couponCodes, user, exchangeRate) {
  if (!couponCodes.length) return [];
  const codes = [...new Set(couponCodes)];
  const coupons = await Coupon.find({ code: { $in: codes } }).lean();
  const byCode = new Map(coupons.map(coupon => [coupon.code, coupon]));
  assertCouponStacking(codes, byCode);
  codes.sort((left, right) => Number(Boolean(byCode.get(left)?.rewardOwner)) - Number(Boolean(byCode.get(right)?.rewardOwner)));
  const appliedCoupons = [];
  for (const code of codes) {
    const coupon = byCode.get(code);
    if (!isCouponAvailable(coupon) || !couponMatchesBuyer(coupon, user?._id)) {
      throw new CheckoutError(`Discount code ${code} is unavailable.`, 409);
    }
    if (coupon.isFirstOrder && (!user || user.hasPlacedFirstOrder || user.firstOrderOfferUsed ||
      await Order.exists({ user: user._id, status: { $ne: "canceled" } }))) {
      throw new CheckoutError(`Discount code ${code} is only available to signed-in customers placing a first order.`, 409);
    }
    const targets = new Set((coupon.applicableProducts || []).map(String));
    const matching = lines.filter(line => !targets.size || targets.has(line.productId));
    const catalogValue = matching.reduce((sum, line) => sum + line.baseLineTotal, 0);
    if (!matching.length || catalogValue < toMinor(coupon.minimumPurchaseAmount || 0)) {
      throw new CheckoutError(`Discount code ${code} does not apply to this cart.`, 409);
    }
    const eligibleValue = matching.reduce((sum, line) => sum + line.lineTotal - line.discount, 0);
    const amount = coupon.type === "percentage"
      ? Math.round(eligibleValue * coupon.value / 100)
      : Math.round(toMinor(coupon.value) * exchangeRate);
    if (coupon.rewardOwner && (amount < 1 || amount > eligibleValue)) {
      throw new CheckoutError(`Your remaining subtotal is too low to use the full value of reward voucher ${code}.`, 409);
    }
    const discount = applyDiscount(matching, amount, code);
    if (discount) appliedCoupons.push({
      coupon: String(coupon._id), code, discount, type: coupon.type, value: coupon.value,
      isFirstOrder: Boolean(coupon.isFirstOrder),
    });
  }
  return appliedCoupons;
}

function getCodes(input) {
  if (!Array.isArray(input) || input.length > 20 ||
    input.some(code => typeof code !== "string" || !code.trim() || code.trim().length > 80)) {
    throw new CheckoutError("The cart contains an invalid discount code.");
  }
  return input.map(code => code.trim().toUpperCase());
}

async function quoteCheckout(input, user) {
  const country = countryCode(input.country);
  const markets = await readMarkets();
  const market = markets.find(entry => entry.country === country);
  if (!market) throw new CheckoutError("Delivery is unavailable for this country.");
  const postalCode = cleanPostalCode(input.postalCode, market);
  const cart = user && input.mode !== "buy-now" ? await Cart.findOne({ user: user._id }).lean() : null;
  const usingSavedCart = user && input.mode !== "buy-now";
  const items = usingSavedCart ? cart?.items : input.items;
  const couponCodes = getCodes(usingSavedCart ? (cart?.appliedCoupons || []).map(coupon => coupon.code) : (input.couponCodes ?? []));
  const lines = await catalogLines(items, market.exchangeRate);
  const subtotal = lines.reduce((total, item) => total + item.lineTotal, 0);
  if (!Number.isSafeInteger(subtotal) || subtotal > 1000000000) {
    throw new CheckoutError("The order value exceeds the online checkout limit. Contact us for a bulk order.");
  }
  const appliedCoupons = await priceCoupons(lines, couponCodes, user, market.exchangeRate);
  const discount = appliedCoupons.reduce((sum, coupon) => sum + coupon.discount, 0);
  const carrier = market.shippingMethod === "shiprocket" ? await quoteShiprocket(postalCode, lines) : null;
  if (market.shippingMethod === "shiprocket" && !carrier) {
    throw new CheckoutError("No courier serves this PIN code for the current cart.", 409);
  }
  const costs = deliveryTotals(market, postalCode, subtotal, discount, carrier?.amount);
  return {
    country, postalCode, currency: market.currency, exchangeRate: market.exchangeRate, taxRate: market.taxRate,
    subtotal, discount, ...costs, lines, appliedCoupons, carrier,
    cartId: cart?._id ? String(cart._id) : null,
    cartVersion: cart && checkoutCartVersion(cart),
  };
}

function serializeQuote(quote) {
  const { country, currency, subtotal, discount, shipping, tax, taxIncluded, taxRate, total } = quote;
  return {
    country, currency, subtotal: subtotal / 100, discount: discount / 100,
    shipping: shipping / 100, tax: tax / 100, taxIncluded, taxRate, total: total / 100,
    ...(quote.carrier && { carrier: { name: quote.carrier.carrier, courierId: quote.carrier.courierId, estimatedDays: quote.carrier.estimatedDays } }),
    amount: total,
    items: quote.lines.map(line => ({
      product: { _id: line.productId, name: line.name, imageURL: line.imageURL, price: line.unit / 100 },
      quantity: line.quantity, attributes: line.attributes ?? {}, discount: line.discount / 100,
    })),
    appliedCoupons: quote.appliedCoupons.map(({ code, discount: minor }) => ({ code, discount: minor / 100 })),
  };
}

module.exports = { quoteCheckout, serializeQuote, checkoutCartVersion, catalogLines, parseLine, maxLines, assertCouponStacking };
