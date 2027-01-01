const test = require("node:test");
const assert = require("node:assert");
const mongoose = require("mongoose");
const { createDatabaseGate } = require("../util/database");

const failures = (t, count) => {
  let calls = 0;
  t.mock.method(console, "error", () => {});
  t.mock.method(mongoose, "connect", async () => {
    calls += 1;
    if (calls <= count) throw new Error("unreachable");
  });
  return () => calls;
};

test("a failed first connection is retried straight away", async (t) => {
  const calls = failures(t, 1);
  let started = 0;
  await createDatabaseGate("mongodb://test", () => { started += 1; })();
  assert.strictEqual(calls(), 2);
  assert.strictEqual(started, 1);
});

test("later requests try again after both attempts fail", async (t) => {
  const calls = failures(t, 2);
  let started = 0;
  const ready = createDatabaseGate("mongodb://test", () => { started += 1; });
  await Promise.all([ready(), ready()]);
  assert.strictEqual(calls(), 2);
  assert.strictEqual(started, 0);
  await ready();
  assert.strictEqual(calls(), 3);
  assert.strictEqual(started, 1);
});
