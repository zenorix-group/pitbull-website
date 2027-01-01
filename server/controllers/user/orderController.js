const jwt = require("jsonwebtoken");
const { isBaseCurrency } = require("../../util/baseCurrency");
const mongoose = require("mongoose");
const Order = require("../../model/orderModel");
const Payment = require("../../model/paymentModel");
const { generateInvoicePDF } = require("../Common/invoicePDFGenFunctions");
const { sendOrderCancelledMail, sendReturnRequestMail, sendAdminOrderCancelledMail, sendAdminReturnRequestMail } = require("../../util/mailFunction");
const transactionResult = require("../../util/transactionResult");
const { cancelOrderInSession } = require("../../util/orderCancellation");
const { customerCanCancel, CUSTOMER_CANCELLABLE } = require("../../util/orderStatus");

// Get all order details
const getOrders = async (req, res) => {
  try {
    const token = req.cookies.user_token;

    const { _id } = jwt.verify(token, process.env.SECRET);

    if (!mongoose.Types.ObjectId.isValid(_id)) {
      throw Error("Invalid ID!!!");
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 10));
    const filter = { user: _id };
    const allowedStatuses = Order.schema.path("status").enumValues;
    if (req.query.status && allowedStatuses.includes(req.query.status)) filter.status = req.query.status;

    const skip = (page - 1) * limit;

    const orders = await Order.find(
      filter,
      {
        address: 0,
        paymentMode: 0,
        deliveryDate: 0,
        user: 0,
        statusHistory: 0,
      }
    )
      .skip(skip)
      .limit(limit)
      .populate("products.productId", { name: 1, imageURL: 1 })
      .sort({ createdAt: -1 });

    const totalAvailableOrders = await Order.countDocuments(filter);

    res.status(200).json({ orders, totalAvailableOrders });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Get a single order details
const getOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const token = req.cookies.user_token;
    if (!token) return res.status(401).json({ error: "Please sign in to view your order." });
    let customer;
    try { customer = jwt.verify(token, process.env.SECRET); } catch { return res.status(401).json({ error: "Please sign in again." }); }
    let find = { user: customer._id };

    if (mongoose.Types.ObjectId.isValid(id)) {
      find._id = id;
    } else {
      find.orderId = id;
    }

    const order = await Order.findOne(find).populate("products.productId", {
      imageURL: 1,
      name: 1,
      description: 1,
    });

    if (!order) {
      throw Error("No Such Order");
    }

    const payment = await Payment.findOne({ order: order._id }).select("status").sort({ createdAt: -1 }).lean();
    res.status(200).json({ order, paymentStatus: payment?.status || null });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Cancelling order
const cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 1000) : "";

    const find = { user: req.user._id };

    if (mongoose.Types.ObjectId.isValid(id)) {
      find._id = id;
    } else {
      find.orderId = id;
    }

    const orderDetails = await Order.findOne(find).populate("products.productId").populate("user", "email firstName lastName");
    if (!orderDetails) return res.status(404).json({ error: "Order not found." });
    if (!isBaseCurrency(orderDetails.currency)) {
      return res.status(409).json({ error: "Contact store support to cancel this order and arrange a refund in the original currency." });
    }

    // Only orders that haven't been dispatched can be cancelled: pending or
    // processing, and no courier AWB attached yet.
    if (!customerCanCancel(orderDetails)) {
      return res.status(400).json({ error: "This order can no longer be cancelled." });
    }

    // Cancel, restock, release discounts and refund in one transaction. The
    // status/AWB condition on the update means only one of several parallel
    // requests can cancel the order, so each side effect happens exactly once.
    const order = await transactionResult(async (session) => {
      const result = await cancelOrderInSession({
        filter: { ...find, $or: [{ "shipment.awb": null }, { "shipment.awb": "" }] },
        fromStatuses: CUSTOMER_CANCELLABLE,
        reason,
      }, session);
      return result?.order || null;
    });

    if (!order) {
      return res.status(409).json({ error: "This order can no longer be cancelled." });
    }

    // Send cancellation email
    try {
      const recipient = orderDetails?.user?.email;
      const customerName = `${orderDetails?.user?.firstName || ''} ${orderDetails?.user?.lastName || ''}`.trim();
      const productsForMail = (orderDetails?.products || []).map((p) => ({
        name: p.productId?.name || '',
        quantity: p.quantity,
        price: p.price,
      }));

      if (recipient) {
        await sendOrderCancelledMail(recipient, {
          customerName,
          orderNumber: orderDetails?.publicId || orderDetails?.orderId,
          productName: productsForMail[0]?.name || '',
          cancellationDate: new Date().toISOString(),
          products: productsForMail,
        });
      }
    } catch (err) {
      console.error('Failed to send cancellation email', err);
    }

    // Determine admin email dynamically based on role
    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
    const adminName = "Admin";

    // Send admin order notification
    try {
      if (adminEmail) await sendAdminOrderCancelledMail(adminEmail, {
        adminName,
        orderNumber: orderDetails?.publicId || orderDetails?.orderId,
        customerName: `${orderDetails?.user?.firstName || ''} ${orderDetails?.user?.lastName || ''}`.trim(),
        productName: orderDetails?.products?.[0]?.productId?.name || '',
        cancellationDate: new Date().toISOString(),
        reason,
      });
    } catch (err) {
      console.error('Failed to send admin cancellation email', err);
    }

    res.status(200).json({ order });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Requesting for returning an order
const requestReturn = async (req, res) => {
  try {
    const { id } = req.params;
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    if (!reason || reason.length > 1000) {
      return res.status(400).json({ error: "Enter a return reason of up to 1,000 characters." });
    }
    const find = { user: req.user._id, status: "delivered" };

    if (mongoose.Types.ObjectId.isValid(id)) {
      find._id = id;
    } else {
      find.orderId = id;
    }

    // Find the order first to validate delivery date
    const order = await Order.findOne(find);
    if (!order) {
      return res.status(404).json({ error: "Delivered order not found." });
    }

    // Determine delivered date from statusHistory (use latest 'delivered' entry if present)
    let deliveredAt = null;
    if (Array.isArray(order.statusHistory) && order.statusHistory.length > 0) {
      for (let i = order.statusHistory.length - 1; i >= 0; i--) {
        const h = order.statusHistory[i];
        if (h.status === "delivered") {
          deliveredAt = h.date;
          break;
        }
      }
    }

    // Fallback to deliveryDate field if present and no statusHistory entry
    if (!deliveredAt && order.deliveryDate) {
      deliveredAt = order.deliveryDate;
    }

    if (!deliveredAt) {
      return res.status(400).json({ error: "Return can only be requested after delivery." });
    }

    const now = new Date();
    const msDiff = now - new Date(deliveredAt);
    const daysElapsed = msDiff / (1000 * 60 * 60 * 24);

    if (daysElapsed > 7) {
      return res.status(400).json({ error: "Return window expired. Returns are allowed only within 7 days of delivery." });
    }

    // Proceed to create a return request
    const updated = await Order.findOneAndUpdate(
      find,
      {
        $set: { status: "return request" },
        $push: {
          statusHistory: {
            status: "return request",
            date: Date.now(),
            reason: reason,
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({ error: "Your order status changed. Refresh the order to see the latest status." });
    }

    res.status(200).json({ order: updated });

    // Send return request email
    try {
      const recipient = req.user.email;
      const customerName = [req.user.firstName, req.user.lastName].filter(Boolean).join(" ");
      const productName = order?.products?.[0]?.productId?.name || '';

      if (recipient) {
        await sendReturnRequestMail(recipient, {
          customerName,
          orderNumber: order?.publicId || order?.orderId,
          productName,
          reasonForReturn: reason,
          returnDate: new Date().toISOString(),
        });
      }
    } catch (err) {
      console.error('Failed to send return request email', err);
    }

    // Send admin return request email
    try {
      const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
      if (!adminEmail) return;
      const adminName = "PITBULL team";

      await sendAdminReturnRequestMail(adminEmail, {
        adminName,
        orderNumber: order?.publicId || order?.orderId,
        customerName: [req.user.firstName, req.user.lastName].filter(Boolean).join(" "),
        productName: order?.products?.[0]?.productId?.name || '',
        reasonForReturn: reason,
        returnDate: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Failed to send admin return request email', err);
    }
  } catch (error) {
    console.error("Return request failed:", error);
    if (!res.headersSent) res.status(500).json({ error: "Could not submit your return request." });
  }
};

// Generating pdf invoices
const generateOrderInvoice = async (req, res) => {
  try {
    const { id } = req.params;

    const token = req.cookies.user_token;
    if (!token) return res.status(401).json({ error: "Please sign in to view your order." });
    let customer;
    try { customer = jwt.verify(token, process.env.SECRET); } catch { return res.status(401).json({ error: "Please sign in again." }); }
    let find = { user: customer._id };

    if (mongoose.Types.ObjectId.isValid(id)) {
      find._id = id;
    } else {
      find.orderId = id;
    }

    const order = await Order.findOne(find).populate("products.productId");

    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    const pdfBuffer = await generateInvoicePDF(order);

    // Set headers for the response
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=invoice.pdf");
    res.setHeader("Content-Length", pdfBuffer.length);

    // Send buffer as response
    res.status(200).send(pdfBuffer);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const orderCount = async (req, res) => {
  try {
    const token = req.cookies.user_token;

    const { _id } = jwt.verify(token, process.env.SECRET);

    if (!mongoose.Types.ObjectId.isValid(_id)) {
      throw Error("Invalid ID!!!");
    }

    const totalOrders = await Order.countDocuments({ user: _id });
    const pendingOrders = await Order.countDocuments({
      user: _id,
      status: "pending",
    });
    const completedOrders = await Order.countDocuments({
      user: _id,
      status: "delivered",
    });

    res.status(200).json({ totalOrders, pendingOrders, completedOrders });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

module.exports = {
  getOrders,
  getOrder,
  cancelOrder,
  requestReturn,
  generateOrderInvoice,
  orderCount,
};
