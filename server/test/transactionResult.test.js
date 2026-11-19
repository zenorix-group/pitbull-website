const assert = require("node:assert/strict");
const { test } = require("node:test");
const mongoose = require("mongoose");
const transactionResult = require("../util/transactionResult");

test("returns the value from the committed attempt instead of the driver response", async (t) => {
  const first = { attempt: 1 };
  const retried = { attempt: 2 };
  t.mock.method(mongoose.connection, "transaction", async (run) => {
    await run(first);
    await run(retried);
    return { ok: 1 };
  });

  const result = await transactionResult(async (session) => ({ attempt: session.attempt }));

  assert.deepEqual(result, { attempt: 2 });
});

test("rejects when the commit fails even after the operation returned a value", async (t) => {
  const commitError = new Error("Commit failed");
  t.mock.method(mongoose.connection, "transaction", async (run) => {
    await run({});
    throw commitError;
  });

  await assert.rejects(transactionResult(async () => ({ order: 1000 })), commitError);
});
