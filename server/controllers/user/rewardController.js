const { CheckoutError } = require("../../util/storeMarkets");
const { accountRewards, redeemPoints } = require("../../util/storeRewards");

function rewardHandler(action) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (req.user.role !== "user") return res.status(403).json({ error: "Rewards are for customer accounts." });
    try {
      return res.json(await action(req.user._id, req.body || {}));
    } catch (error) {
      if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
      console.error("Could not process rewards:", error.message);
      return res.status(503).json({ error: "Rewards are temporarily unavailable." });
    }
  };
}

const getRewards = rewardHandler(accountRewards);
const redeemRewards = rewardHandler(async (user, { points, redemptionKey }) => ({
  voucher: await redeemPoints(user, points, redemptionKey),
}));

module.exports = { getRewards, redeemRewards };
