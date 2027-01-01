const mongoose = require("mongoose");

// Give up on an unreachable cluster well before the visitor's request does.
const OPTIONS = { serverSelectionTimeoutMS: 8000 };

const waitForReconnect = () => new Promise((resolve) => {
  const done = () => {
    clearTimeout(timer);
    mongoose.connection.off("connected", done);
    mongoose.connection.off("reconnected", done);
    resolve();
  };
  const timer = setTimeout(done, OPTIONS.serverSelectionTimeoutMS);
  mongoose.connection.on("connected", done);
  mongoose.connection.on("reconnected", done);
});

// Returns a function to call before using the database. A failed first
// connection is retried, both at once and on later calls, so one bad start
// doesn't leave a server instance without a database for good.
function createDatabaseGate(uri, onFirstConnect) {
  let connectedOnce = false;
  let connecting = null;

  const connect = async () => {
    try {
      await mongoose.connect(uri, OPTIONS);
    } catch (error) {
      console.error("MongoDB Connection Error, retrying:", error.message);
      await mongoose.connect(uri, OPTIONS);
    }
    connectedOnce = true;
    onFirstConnect?.();
  };

  return () => {
    if (mongoose.connection.readyState === 1) return Promise.resolve();
    // Once connected, the driver reconnects by itself; just wait for it.
    if (connectedOnce) return waitForReconnect();
    connecting ||= connect()
      .catch((error) => console.error("MongoDB Connection Error:", error.message))
      .finally(() => { connecting = null; });
    return connecting;
  };
}

module.exports = { createDatabaseGate };
