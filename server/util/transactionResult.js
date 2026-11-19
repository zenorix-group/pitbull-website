const mongoose = require("mongoose");

async function transactionResult(run) {
  // The MongoDB driver bundled with Mongoose 7 resolves to the commit response.
  // Each retry replaces the result, and errors still propagate from transaction().
  let result;
  await mongoose.connection.transaction(async (session) => {
    result = await run(session);
  });
  return result;
}

module.exports = transactionResult;
