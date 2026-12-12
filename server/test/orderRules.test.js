const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  canTransition, canMarkReturned, normalizeStatus, statusFilterValues, customerCanCancel, sourcesFor, roundMoney,
} = require("../util/orderStatus");
const { parseManualOrderInput } = require("../util/manualOrder");
const { deliveryTotals, CheckoutError } = require("../util/storeMarkets");
const { getShippingCharge } = require("../utils/shippingCharges");
const { assertCouponStacking } = require("../util/checkoutQuote");
const { couponValueError } = require("../model/couponModel");
const { paidAfterQuoteExpired, refundableAmount } = require("../util/checkoutRefundRules");
const { nextEnabledSince } = require("../util/storeRewards");
const { authorizedCron } = require("../controllers/cron/cronController");
const { managerProductUpdate } = require("../controllers/manager/managerController");

const productId = "64b7f0c2a1b2c3d4e5f6a7b8";

test("admin status transitions follow the order workflow", () => {
  assert.ok(canTransition("pending", "processing"));
  assert.ok(canTransition("pending", "canceled"));
  assert.ok(canTransition("processing", "shipped"));
  assert.ok(canTransition("shipped", "delivered"));
  assert.ok(!canTransition("shipped", "canceled"));
  assert.ok(!canTransition("delivered", "pending"));
  assert.ok(!canTransition("canceled", "processing"));
  assert.ok(!canTransition("cancelled", "pending"), "legacy spelling is final too");
  assert.ok(!canTransition("returned", "delivered"));
  assert.ok(canTransition("pickup completed", "returned"));
  assert.deepEqual(sourcesFor("returned"), ["pickup completed"]);
});

test("a confirmed order can be delivered or returned from the order screen", () => {
  assert.ok(canTransition("processing", "delivered"));
  assert.ok(canMarkReturned("processing"));
  assert.ok(canMarkReturned("delivered"));
  assert.ok(!canMarkReturned("pending"));
});

test("both spellings of canceled are matched", () => {
  assert.equal(normalizeStatus("cancelled"), "canceled");
  assert.deepEqual(statusFilterValues("cancelled"), ["canceled", "cancelled"]);
  assert.deepEqual(statusFilterValues("shipped"), ["shipped"]);
});

test("customers cannot cancel after an AWB is attached", () => {
  assert.ok(customerCanCancel({ status: "processing" }));
  assert.ok(!customerCanCancel({ status: "processing", shipment: { awb: "AWB12345" } }));
  assert.ok(!customerCanCancel({ status: "shipped" }));
});

test("money rounds to two decimals", () => {
  assert.equal(roundMoney(0.1 + 0.2), 0.3);
  assert.equal(roundMoney(1.005), 1.01);
});

test("manual orders coerce and validate quantities and shipping", () => {
  const parsed = parseManualOrderInput({ products: [{ productId, quantity: "2" }], shipping: "49.5" });
  assert.deepEqual(parsed.lines, [{ productId, quantity: 2, attributes: {} }]);
  assert.equal(parsed.shipping, 49.5);
  assert.equal(parsed.paymentMode, "cashOnDelivery");
  assert.throws(() => parseManualOrderInput({ products: [{ productId, quantity: 0 }] }), /whole numbers/);
  assert.throws(() => parseManualOrderInput({ products: [{ productId, quantity: 1.5 }] }), /whole numbers/);
  assert.throws(() => parseManualOrderInput({ products: [{ productId, quantity: "2abc" }] }), /whole numbers/);
  assert.throws(() => parseManualOrderInput({ products: [{ productId, quantity: 1 }], shipping: -5 }), /non-negative/);
  assert.throws(() => parseManualOrderInput({ products: [{ productId, quantity: 1 }], shipping: "abc" }), /non-negative/);
  assert.throws(() => parseManualOrderInput({ products: [] }), /at least one/);
});

test("free shipping is judged on the subtotal after discounts", () => {
  const flat = { shippingMethod: "flat", shippingPrice: 10, freeShippingAt: 100, taxRate: 0, taxMode: "exclusive", taxOnShipping: false };
  assert.equal(deliveryTotals(flat, "", 12000, 0).shipping, 0);
  assert.equal(deliveryTotals(flat, "", 12000, 3000).shipping, 1000);
  const india = { shippingMethod: "india-postcode", taxRate: 0, taxMode: "exclusive", taxOnShipping: false };
  assert.equal(deliveryTotals(india, "682001", 150000, 0).shipping, 0);
  assert.equal(deliveryTotals(india, "682001", 150000, 20000).shipping, 9900);
  assert.equal(getShippingCharge("110001", 1399), 0);
});

test("only one store coupon per order; reward vouchers stack", () => {
  const byCode = new Map([
    ["SAVE10", { code: "SAVE10" }],
    ["WELCOME", { code: "WELCOME", isFirstOrder: true }],
    ["PBR-1", { code: "PBR-1", rewardOwner: "u1" }],
    ["PBR-2", { code: "PBR-2", rewardOwner: "u1" }],
  ]);
  assert.doesNotThrow(() => assertCouponStacking(["SAVE10", "PBR-1", "PBR-2"], byCode));
  assert.throws(() => assertCouponStacking(["SAVE10", "WELCOME"], byCode), (error) =>
    error instanceof CheckoutError && /Only one discount code/.test(error.message) && /WELCOME/.test(error.message));
});

test("percentage coupons must be between 1 and 100", () => {
  assert.equal(couponValueError("percentage", 10), null);
  assert.equal(couponValueError("percentage", "100"), null);
  assert.match(couponValueError("percentage", 150), /between 1 and 100/);
  assert.match(couponValueError("percentage", 0), /between 1 and 100/);
  assert.equal(couponValueError("fixed", 500), null);
  assert.match(couponValueError("fixed", -1), /negative/);
  assert.match(couponValueError("fixed", "abc"), /numeric/);
});

test("quotes expire 30 minutes after creation, judged by payment creation time", () => {
  const quotedAt = new Date("2026-01-01T10:00:00Z");
  const seconds = (iso) => new Date(iso).getTime() / 1000;
  assert.equal(paidAfterQuoteExpired(quotedAt, seconds("2026-01-01T10:29:00Z")), false);
  assert.equal(paidAfterQuoteExpired(quotedAt, seconds("2026-01-01T10:31:00Z")), true);
  assert.equal(paidAfterQuoteExpired(quotedAt, undefined), false);
});

test("refundable amount never exceeds what is left on the payment", () => {
  assert.equal(refundableAmount({ amount: 50000, amount_refunded: 0, status: "captured" }), 50000);
  assert.equal(refundableAmount({ amount: 50000, amount_refunded: 20000, status: "captured" }), 30000);
  assert.equal(refundableAmount({ amount: 50000, amount_refunded: 50000, status: "refunded" }), 0);
});

test("re-enabling rewards starts a new earning window", () => {
  const then = new Date("2025-01-01");
  const now = new Date("2026-06-01");
  assert.equal(nextEnabledSince({ enabled: true, enabledSince: then }, true, now), then);
  assert.equal(nextEnabledSince({ enabled: false, enabledSince: then }, true, now), now);
  assert.equal(nextEnabledSince({}, true, now), now);
  assert.equal(nextEnabledSince({ enabled: true, enabledSince: then }, false, now), then);
});

test("cron endpoints require the bearer secret", () => {
  const secret = "s".repeat(32);
  assert.ok(authorizedCron(`Bearer ${secret}`, secret));
  assert.ok(!authorizedCron(`Bearer wrong`, secret));
  assert.ok(!authorizedCron(undefined, secret));
  assert.ok(!authorizedCron("Bearer ", ""), "no secret configured keeps the endpoint closed");
});

test("managers can only change stock fields", () => {
  const update = managerProductUpdate({ stockQuantity: "7", price: 1, managerId: "x", status: "published" });
  assert.deepEqual(update, { stockQuantity: 7, status: "published" });
  assert.throws(() => managerProductUpdate({ price: 1 }), /Nothing to update/);
  assert.throws(() => managerProductUpdate({ stockQuantity: -1 }), /whole number/);
  assert.throws(() => managerProductUpdate({ status: "draft" }), /valid product status/);
});
