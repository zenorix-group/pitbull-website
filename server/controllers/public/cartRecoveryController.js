const { CheckoutError } = require("../../util/storeMarkets");
const {
  recoverySettings, saveRecoverySettings, readyToSend, captureRecovery, cancelRecovery, loadRecovery, optOutFromLink,
} = require("../../util/cartRecovery");
const { Recovery } = require("../../model/cartRecoveryModel");

function handler(action) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      return res.json(await action(req.body || {}, req.user));
    } catch (error) {
      if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
      console.error("Cart recovery request failed:", error.code || error.name);
      return res.status(503).json({ error: "Cart recovery is temporarily unavailable." });
    }
  };
}

const getRecoveryAvailability = handler(async () => ({
  enabled: readyToSend() && (await recoverySettings()).enabled,
}));
const saveCartReminder = handler(async (input, user) => { await captureRecovery(input, user); return { saved: true }; });
const cancelCartReminder = handler(async ({ key, revision }, user) => { await cancelRecovery(key, revision, user); return { canceled: true }; });
const recoverCart = handler(({ token }, user) => loadRecovery(token, user));
const unsubscribe = handler(async ({ token }) => { await optOutFromLink(token); return { canceled: true }; });

const getRecoverySettings = handler(async () => {
  const [settings, counts] = await Promise.all([
    recoverySettings(),
    Recovery.aggregate([
      { $match: { expiresAt: { $gt: new Date() } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);
  return { settings, counts: Object.fromEntries(counts.map(({ _id, count }) => [_id, count])), smtpReady: readyToSend() };
});
const updateRecoverySettings = handler(async input => ({ settings: await saveRecoverySettings(input), smtpReady: readyToSend() }));

module.exports = {
  getRecoveryAvailability, saveCartReminder, cancelCartReminder, recoverCart, unsubscribe, getRecoverySettings, updateRecoverySettings,
};
