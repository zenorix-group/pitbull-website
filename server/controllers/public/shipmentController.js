const mongoose = require("mongoose");
const Order = require("../../model/orderModel");
const { CheckoutError } = require("../../util/storeMarkets");
const { normalizeAwb, trackShiprocket } = require("../../util/shiprocket");
const { isPublicId, orderFilter, trackingEmail, verifyTrackingEmail } = require("../../util/orderTracking");

function shippingHandler(action) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      if (mongoose.connection.readyState !== 1) throw new CheckoutError("Shipment information is temporarily unavailable.", 503);
      return res.json(await action(req, orderFilter(req.params.id)));
    } catch (error) {
      if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
      if (error.code === 11000) return res.status(409).json({ error: "This AWB is already linked to another order." });
      console.error("Shipping request failed:", error.code || error.name);
      return res.status(503).json({ error: "Shipment information is temporarily unavailable." });
    }
  };
}

async function courierStatus(order) {
  if (!order?.shipment?.awb || order.shipment.provider !== "shiprocket") {
    throw new CheckoutError("Courier tracking is not available for this order yet.", 404);
  }
  const shipment = await trackShiprocket(order.shipment.awb);
  if (!shipment) throw new CheckoutError("The courier has not published a tracking update yet.", 404);
  // Provider responses can contain addresses and recipient information. Return only status.
  return { shipment: { status: shipment.status, carrier: shipment.carrier || order.shipment.carrier } };
}

const getGuestShipmentStatus = shippingHandler(async (req, filter) => {
  const byPublicId = isPublicId(req.params.id);
  const email = byPublicId ? null : trackingEmail(req.body?.email);
  const order = await Order.findOne(filter).select("shipment guestEmail address.email").lean();
  if (!byPublicId) verifyTrackingEmail(order, email);
  return courierStatus(order);
});

const getShipmentStatus = shippingHandler(async (req, filter) => {
  const order = await Order.findOne({ ...filter, user: req.user._id }).select("shipment").lean();
  return courierStatus(order);
});

const linkShipment = shippingHandler(async (req, filter) => {
  const order = await Order.findOne(filter).select("marketCountry address.country shipment status").lean();
  if (!order) throw new CheckoutError("Order not found.", 404);
  const country = String(order.marketCountry || order.address?.country || "").trim().toLowerCase();
  if (!["india", "in"].includes(country)) throw new CheckoutError("Shiprocket tracking is available for India orders.");
  if (["canceled", "cancelled", "returned"].includes(order.status)) {
    throw new CheckoutError("This order is no longer eligible for a shipment.", 409);
  }
  const awb = normalizeAwb(req.body?.awb);
  const tracking = await trackShiprocket(awb);
  if (!tracking) throw new CheckoutError("Shiprocket could not find that AWB. Verify it in your Shiprocket account.", 404);
  const updated = await Order.findOneAndUpdate({
    ...filter, status: { $nin: ["canceled", "cancelled", "returned"] },
  }, { $set: {
    "shipment.provider": "shiprocket", "shipment.awb": awb,
    ...(tracking.carrier && { "shipment.carrier": tracking.carrier }),
  } }, { new: true }).select("shipment").lean();
  if (!updated) throw new CheckoutError("The order changed. Reload and try again.", 409);
  return { shipment: updated.shipment, status: tracking.status };
});

module.exports = { getGuestShipmentStatus, getShipmentStatus, linkShipment };
