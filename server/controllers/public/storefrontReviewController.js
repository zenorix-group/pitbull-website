const Review = require("../../model/reviewModel");
const Product = require("../../model/productModel");

async function getStorefrontReviews(_req, res) {
  try {
    const reviews = await Review.aggregate([
      { $match: { rating: { $gte: 1, $lte: 5 } } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $lookup: {
          from: Product.collection.name,
          localField: "product",
          foreignField: "_id",
          pipeline: [
            { $match: { status: { $in: ["published", "low quantity", "out of stock"] } } },
            { $project: { name: 1 } },
          ],
          as: "product",
        },
      },
      { $unwind: "$product" },
      { $limit: 6 },
      { $project: { name: 1, title: 1, body: 1, rating: 1, product: 1 } },
    ]);
    return res.json({ reviews });
  } catch (error) {
    console.error("Could not load storefront reviews:", error.message);
    return res.status(503).json({ error: "Reviews are temporarily unavailable." });
  }
}

module.exports = { getStorefrontReviews };
