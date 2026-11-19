const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Review = require("../../model/reviewModel");
const Product = require("../../model/productModel");
const Order = require("../../model/orderModel");
const { CheckoutError } = require("../../util/storeMarkets");
const { orderFilter, trackingEmail, verifyTrackingEmail } = require("../../util/orderTracking");
const { productStatus } = require("../../util/storefrontSeo");
const transactionResult = require("../../util/transactionResult");

const validId = (id) => /^[a-f\d]{24}$/i.test(id);
const reviewerFields = "firstName lastName profileImgURL";
const purchasedStatuses = ["delivered", "return request", "return approved", "return rejected", "pickup completed", "returned"];

function reviewResponse(review) {
  return {
    _id: review._id,
    name: review.name || [review.user?.firstName, review.user?.lastName].filter(Boolean).join(" ") || "Customer",
    rating: review.rating,
    title: review.title,
    body: review.body,
    images: review.images || [],
    createdAt: review.createdAt,
    isUpdated: review.isUpdated,
    verifiedPurchase: review.verifiedPurchase === true,
    user: review.user || null,
    product: review.product,
  };
}

function reviewFields(input) {
  const { rating, title, body } = input || {};
  if ((typeof rating !== "number" && typeof rating !== "string") || !/^[1-5]$/.test(String(rating))) {
    throw new CheckoutError("Choose a rating from 1 to 5 stars.");
  }
  const summary = typeof title === "string" ? title.trim() : "";
  const comment = typeof body === "string" ? body.trim() : "";
  if (!summary || summary.length > 100 || !comment || comment.length > 1000) {
    throw new CheckoutError("Enter a title of up to 100 characters and a review of up to 1,000 characters.");
  }
  return { rating: Number(rating), title: summary, body: comment };
}

async function ratingSummary(product, session) {
  const counts = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(product), rating: { $gte: 1, $lte: 5 } } },
    { $group: { _id: { $floor: { $add: ["$rating", 0.5] } }, count: { $sum: 1 }, score: { $sum: "$rating" } } },
  ]).session(session || null);
  const breakdown = [0, 0, 0, 0, 0];
  let totalReviews = 0;
  let score = 0;
  for (const bucket of counts) {
    breakdown[bucket._id - 1] = bucket.count;
    totalReviews += bucket.count;
    score += bucket.score;
  }
  return { totalReviews, rating: totalReviews ? score / totalReviews : 0, breakdown };
}

async function updateSummary(product, session) {
  const summary = await ratingSummary(product, session);
  await Product.updateOne({ _id: product }, { $set: {
    rating: summary.rating,
    numberOfReviews: summary.totalReviews,
  } }, { session });
  return summary;
}

function reviewHandler(action) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      if (mongoose.connection.readyState !== 1) throw new CheckoutError("Reviews are temporarily unavailable.", 503);
      return await action(req, res);
    } catch (error) {
      if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
      console.error("Review request failed:", error.code || error.name);
      return res.status(503).json({ error: "Reviews are temporarily unavailable." });
    }
  };
}

const createNewReview = reviewHandler(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw new CheckoutError("Product not found.", 404);
  const fields = reviewFields(req.body);
  const userId = req.user?._id;
  const name = typeof req.body.name === "string" && req.body.name.trim()
    ? req.body.name.trim()
    : req.user?.firstName;
  if (!name || name.length > 100) throw new CheckoutError("Enter a display name of up to 100 characters.");
  const email = trackingEmail(userId ? req.user.email : req.body.email);
  const orderNumber = userId ? null : String(req.body.orderNumber || "").trim().replace(/^#/, "");
  if (!userId && !orderNumber) throw new CheckoutError("Enter the order number for your purchase.");
  const purchase = await Order.findOne({
    ...(userId ? { user: userId } : { ...orderFilter(orderNumber), user: null }),
    "products.productId": id,
    status: { $in: purchasedStatuses },
  }).select("guestEmail address.email").sort({ createdAt: -1 }).lean();
  if (!userId) verifyTrackingEmail(purchase, email);
  const images = (req.files || []).map((file) => file.path || file.filename);
  const result = await transactionResult(async (session) => {
    const product = await Product.exists({ _id: id, isActive: { $ne: false }, status: productStatus }).session(session);
    if (!product) throw new CheckoutError("Product not found.", 404);
    const owner = userId ? { user: userId } : { user: null, order: purchase._id };
    const existing = await Review.findOne({ product: id, ...owner }).sort({ createdAt: -1 }).session(session);
    const verifiedPurchase = Boolean(purchase || existing?.verifiedPurchase);
    const review = existing || new Review({ product: id, user: userId || null });
    review.set({
      ...fields, name, email, verifiedPurchase, isUpdated: Boolean(existing),
      ...(purchase && { order: purchase._id }),
      ...(images.length && { images }),
    });
    await review.save({ session });
    const summary = await updateSummary(id, session);
    return { status: existing ? 200 : 201, review: reviewResponse(review), summary };
  });
  return res.status(result.status).json({ success: true, review: result.review, ...result.summary });
});

const readProductReviews = reviewHandler(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw new CheckoutError("Invalid product ID.");
  if (!await Product.exists({ _id: id, isActive: { $ne: false }, status: productStatus })) {
    throw new CheckoutError("Product not found.", 404);
  }
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
  const requested = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const summary = await ratingSummary(id);
  const page = Math.min(requested, Math.max(1, Math.ceil(summary.totalReviews / limit)));
  const reviews = await Review.find({ product: id, rating: { $gte: 1, $lte: 5 } })
    .select("-email")
    .populate("user", reviewerFields)
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();
  let currentUserId = null;
  try {
    if (req.cookies?.user_token && process.env.SECRET) {
      currentUserId = jwt.verify(req.cookies.user_token, process.env.SECRET)._id;
    }
  } catch { /* Public reviews can be read with an expired session. */ }
  return res.json({ reviews: reviews.map(reviewResponse), currentUserId, page, ...summary });
});

const readProductReview = reviewHandler(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw new CheckoutError("Invalid product ID.");
  const review = await Review.findOne({ product: id, user: req.user._id })
    .sort({ createdAt: -1 }).populate("product", "name imageURL").lean();
  if (!review) return res.status(404).json({ message: "No review found for this product", canReview: true });
  return res.json({ review: reviewResponse(review) });
});

const readOrderReview = reviewHandler(async (req, res) => {
  const order = await Order.findOne({ ...orderFilter(req.params.id), user: req.user._id }).select("products.productId").lean();
  if (!order) throw new CheckoutError("Order not found.", 404);
  const products = order.products.map((item) => item.productId);
  const reviews = await Review.find({ product: { $in: products }, user: req.user._id })
    .select("-email").populate("user", reviewerFields).lean();
  return res.json({ reviews: reviews.map(reviewResponse) });
});

const editReview = reviewHandler(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw new CheckoutError("Review not found.", 404);
  const fields = reviewFields(req.body);
  const result = await transactionResult(async (session) => {
    const review = await Review.findOneAndUpdate({ _id: id, user: req.user._id },
      { $set: { ...fields, isUpdated: true } }, { new: true, runValidators: true, session })
      .populate("user", reviewerFields).lean();
    if (!review) throw new CheckoutError("Review not found.", 404);
    return { review: reviewResponse(review), ...await updateSummary(review.product, session) };
  });
  return res.json(result);
});

const deleteReview = reviewHandler(async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) throw new CheckoutError("Review not found.", 404);
  const canModerate = req.user.role === "superAdmin" ||
    (req.user.role === "admin" && req.user.permissions?.some((permission) => ["products", "products:delete"].includes(permission)));
  const result = await transactionResult(async (session) => {
    const review = await Review.findOneAndDelete({ _id: id, ...(!canModerate && { user: req.user._id }) }, { session }).lean();
    if (!review) throw new CheckoutError("Review not found.", 404);
    return { review: reviewResponse(review), ...await updateSummary(review.product, session) };
  });
  return res.json(result);
});

module.exports = { createNewReview, readProductReviews, readProductReview, deleteReview, editReview, readOrderReview };
