const Order = require("../../model/orderModel");
const mongoose = require("mongoose");
const { CheckoutError } = require("../../util/storeMarkets");
const { isPublicId, orderFilter, trackingEmail, verifyTrackingEmail } = require("../../util/orderTracking");

/**
 * POST /api/public/order/:id
 * Fetch order details for guest tracking
 */
const getPublicOrder = async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    // The random order ID is proof enough; a sequential number also needs the email.
    const byPublicId = isPublicId(req.params.id);
    const email = byPublicId ? null : trackingEmail(req.body?.email);
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: "Order tracking is temporarily unavailable." });
    }

    const order = await Order.findOne(orderFilter(req.params.id))
      .select("orderId publicId status statusHistory.status statusHistory.date trackingId createdAt deliveryDate subTotal shipping tax taxIncluded discount totalPrice currency guestEmail address.email address.city address.regionState address.country products.productId products.quantity products.price shipment.provider shipment.awb");
    if (!order) return res.status(404).json({ error: "No order matched that order ID." });
    if (!byPublicId) verifyTrackingEmail(order, email);
    await order.populate("products.productId", { imageURL: 1, name: 1, description: 1 });

    const response = order.toObject();
    delete response.guestEmail;
    if (response.address) delete response.address.email;
    delete response.shipment;
    res.status(200).json({
      order: {
        ...response,
        trackingAvailable: order.shipment?.provider === "shiprocket" && Boolean(order.shipment.awb),
      },
    });
  } catch (error) {
    if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
    console.error("Public getOrder error:", error);
    res.status(503).json({ error: "Order tracking is temporarily unavailable." });
  }
};

module.exports = { getPublicOrder };
