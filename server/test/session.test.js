const test = require("node:test");
const assert = require("node:assert");
const jwt = require("jsonwebtoken");

process.env.SECRET = "test-secret";
const { setSessionCookie, renewSessionCookie } = require("../util/session");

const recorder = () => {
  const calls = [];
  return { calls, cookie: (...args) => calls.push(args) };
};
const DAY = 86400;
const now = () => Math.floor(Date.now() / 1000);
const id = "507f1f77bcf86cd799439011";

test("customers get 30 days, staff one day", () => {
  for (const [role, days] of [["user", 30], ["admin", 1], ["superAdmin", 1]]) {
    const res = recorder();
    setSessionCookie(res, { _id: id, role });
    const [name, token, options] = res.calls[0];
    const { iat, exp } = jwt.verify(token, process.env.SECRET);
    assert.strictEqual(name, "user_token");
    assert.strictEqual(exp - iat, days * DAY);
    assert.strictEqual(options.maxAge, days * DAY * 1000);
    assert.strictEqual(options.httpOnly, true);
  }
});

test("only a customer session older than a day is renewed", () => {
  const res = recorder();
  renewSessionCookie(res, { _id: id, role: "user" }, now() - 60);
  renewSessionCookie(res, { _id: id, role: "admin" }, now() - 2 * DAY);
  assert.strictEqual(res.calls.length, 0);
  renewSessionCookie(res, { _id: id, role: "user" }, now() - 2 * DAY);
  assert.strictEqual(res.calls.length, 1);
});
