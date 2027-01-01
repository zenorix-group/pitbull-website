const test = require("node:test");
const assert = require("node:assert");
const Order = require("../model/orderModel");
const { isPublicId } = require("../util/orderTracking");

test("new order IDs are PB-, six digits and two letters, and can be tracked", () => {
  for (let i = 0; i < 500; i += 1) {
    const id = Order.newPublicId();
    assert.match(id, /^PB-[2-9]{6}[A-HJ-NP-Z]{2}$/);
    assert.ok(isPublicId(id));
  }
});
