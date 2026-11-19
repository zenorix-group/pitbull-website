const Coupon = require("../../model/couponModel");
const getActivePromotions = async (_req, res) => {
  try {
    const now = new Date();
    const promotions = await Coupon.find({
      isFlashSale: true,
      rewardOwner: null,
      isActive: true,
      $and: [
        { $or: [{ startDate: { $exists: false } }, { startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ expirationDate: { $exists: false } }, { expirationDate: null }, { expirationDate: { $gt: now } }] },
        { $or: [{ maximumUses: null }, { maximumUses: { $exists: false } }, { maximumUses: 0 }, { $expr: { $lt: ["$used", "$maximumUses"] } }] },
      ],
    })
      .select("code description type value startDate expirationDate")
      .sort({ startDate: 1, createdAt: -1 })
      .limit(20)
      .lean();
    return res.status(200).json({ promotions });
  } catch (error) {
    return res.status(500).json({ error: "Could not load current promotions" });
  }
};

module.exports = { getActivePromotions };
