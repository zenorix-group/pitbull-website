const { CheckoutError } = require("../../util/storeMarkets");
const { readRewards, saveRewards } = require("../../util/storeRewards");

async function rewardSettings(req, res) {
  try {
    const settings = req.method === "PUT" ? await saveRewards(req.body) : await readRewards();
    return res.set("Cache-Control", "no-store").json({ settings });
  } catch (error) {
    if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
    console.error("Reward settings unavailable:", error.message);
    return res.status(503).json({ error: "Reward settings are temporarily unavailable." });
  }
}

module.exports = { rewardSettings };
