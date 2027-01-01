const Order = require("../../model/orderModel");
const mongoose = require("mongoose");
const Payment = require("../../model/paymentModel");
const Product = require("../../model/productModel");
const uuid = require("uuid");
const { generateInvoicePDF } = require("../Common/invoicePDFGenFunctions");
const managerOrderModel = require("../../model/managerOrderModel");
const { sendOrderShippedMail, sendOrderDeliveredMail, sendOrderPlacedMail, sendOrderConfirmedMail } = require("../../util/mailFunction");
const PendingOrder = require("../../model/pendingOrderModel");
const { retryCapturedCheckout } = require("../../util/razorpayCheckout");
const { CheckoutError } = require("../../util/storeMarkets");
const transactionResult = require("../../util/transactionResult");
const { cancelOrderInSession } = require("../../util/orderCancellation");
const { restockOrderLines } = require("../../util/orderRefund");
const {
  ADMIN_ORDER_STATUSES, normalizeStatus, canTransition, canMarkReturned, statusFilterValues, roundMoney,
} = require("../../util/orderStatus");
const { parseManualOrderInput } = require("../../util/manualOrder");
const { escapeRegex } = require("../../util/escapeRegex");

class OrderRuleError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.status = status;
  }
}

// Takes stock for a manual order inside the transaction, including the
// variant option quantities, and rejects the order when stock is short.
async function takeManualStock(lines, session) {
  const products = new Map();
  for (const line of lines) {
    let product = products.get(line.productId);
    if (!product) {
      product = await Product.findById(line.productId).session(session);
      if (!product) throw new OrderRuleError(`Product not found: ${line.productId}`, 400);
      products.set(line.productId, product);
    }
    if ((Number(product.stockQuantity) || 0) < line.quantity) {
      throw new OrderRuleError(`Insufficient stock for ${product.name}.`);
    }
    product.stockQuantity -= line.quantity;
    for (const [name, value] of Object.entries(line.attributes)) {
      const option = product.attributes.find((attribute) => attribute.name === name && attribute.value === value);
      if (!option) throw new OrderRuleError(`${product.name} has no option ${name}: ${value}.`, 400);
      if (Number.isFinite(option.quantity)) {
        if (option.quantity < line.quantity) {
          throw new OrderRuleError(`Insufficient stock for ${product.name} (${name}: ${value}).`);
        }
        option.quantity -= line.quantity;
      }
    }
  }
  for (const product of products.values()) {
    // Only adjust stock-driven statuses; never publish a draft or hidden product.
    if (["published", "low quantity", "out of stock"].includes(product.status)) {
      product.status = product.stockQuantity === 0 ? "out of stock" : product.stockQuantity <= 5 ? "low quantity" : "published";
    }
    await product.save({ session, validateModifiedOnly: true });
  }
  return products;
}

/**
 * POST /api/admin/order/manual
 * Create a manual order from admin panel
 */
const createManualOrder = async (req, res) => {
  try {
    const { customerInfo, address = {}, paymentStatus, notes } = req.body || {};
    const { lines, shipping, paymentMode } = parseManualOrderInput(req.body || {});
    if (!customerInfo || typeof customerInfo !== "object") {
      return res.status(400).json({ error: "Enter the customer's details." });
    }

    const savedOrder = await transactionResult(async (session) => {
      const products = await takeManualStock(lines, session);
      const orderLines = lines.map((line) => {
        const product = products.get(line.productId);
        const price = roundMoney(product.price);
        return {
          productId: product._id,
          quantity: line.quantity,
          attributes: line.attributes,
          price,
          markup: product.markup || 0,
          totalPrice: roundMoney(price * line.quantity),
        };
      });
      const subTotal = roundMoney(orderLines.reduce((sum, line) => sum + line.totalPrice, 0));
      const tax = 0;
      const totalPrice = roundMoney(subTotal + shipping + tax);

      const order = new Order({
        guestEmail: customerInfo.email,
        guestPhone: customerInfo.phoneNumber,
        address: {
          ...address,
          firstName: customerInfo.firstName,
          lastName: customerInfo.lastName,
          email: customerInfo.email,
          phoneNumber: customerInfo.phoneNumber,
        },
        status: "pending",
        statusHistory: [{ status: "pending" }],
        subTotal,
        shipping,
        tax,
        totalPrice,
        products: orderLines,
        paymentMode,
        totalQuantity: orderLines.reduce((sum, line) => sum + line.quantity, 0),
        notes,
        isRead: true, // Admin created it, so no need for notification badge
      });
      await order.save({ session });

      await Payment.create([{
        order: order._id,
        ...(paymentStatus === "success" && { payment_id: `manual_${uuid.v4()}` }),
        status: paymentStatus === "success" ? "success" : "pending",
        paymentMode,
        amount: totalPrice,
      }], { session });

      order.$locals.productNames = lines.map((line) => products.get(line.productId).name);
      return order;
    });

    // Send Confirmation Email (Optional but recommended)
    if (customerInfo.email) {
      const names = savedOrder.$locals.productNames || [];
      sendOrderPlacedMail(customerInfo.email, {
        customerName: `${customerInfo.firstName} ${customerInfo.lastName}`,
        orderNumber: savedOrder.publicId,
        productName: names.length > 1 ? "Multiple items" : names[0],
        totalPrice: savedOrder.totalPrice,
        address: `${address.address}, ${address.city}, ${address.regionState} - ${address.pinCode}`
      }).catch(err => console.error("Manual order email failed:", err));
    }

    res.status(201).json({ success: true, order: savedOrder });
  } catch (error) {
    console.error("Manual order creation error:", error.message);
    res.status(error.status || 400).json({ error: error.message });
  }
};

// Checks a status query value against the order enum (either spelling of canceled).
function isValidStatus(status) {
  return Order.schema.path("status").enumValues.includes(normalizeStatus(status));
}

const LISTED_STATUSES = ["pending", "processing", "shipped", "delivered", "canceled", "cancelled", "returned"];

// Get a single order details
const getOrder = async (req, res) => {
  try {
    const { id } = req.params;

    let find = {};

    if (mongoose.Types.ObjectId.isValid(id)) {
      find._id = id;
    } else {
      find.orderId = id;
    }

    // console.log(find);

    const order = await Order.findOne(find).populate("products.productId", {
      imageURL: 1,
      name: 1,
    });

    // console.log(order);

    if (!order) {
      throw Error("No Such Order");
    }

    res.status(200).json({ order });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Get a single order details
const getManagerOrder = async (req, res) => {
  try {
    const { id } = req.params;

    let find = {};

    if (mongoose.Types.ObjectId.isValid(id)) {
      find._id = id;
    } else {
      find.orderId = id;
    }

    // Managers may only open order lines for their own products.
    if (req.user?.role === "manager") find.managerId = req.user._id;

    const order = await managerOrderModel.findOne(find);

    if (!order) {
      throw Error("No Such Order");
    }

    res.status(200).json({ order });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Get Orders List
const getOrders = async (req, res) => {
  try {
    const {
      status,
      search,
      page = 1,
      limit = 10,
      startingDate,
      endingDate,
    } = req.query;

    let filter = {};

    // Date
    if (startingDate) {
      const date = new Date(startingDate);
      filter.createdAt = { $gte: date };
    }
    if (endingDate) {
      const date = new Date(endingDate);
      filter.createdAt = { ...filter.createdAt, $lte: date };
    }

    if (status) {
      if (!isValidStatus(status)) {
        throw Error("Not a valid status");
      }
      filter.status = { $in: statusFilterValues(status) };
    } else {
      filter.status = { $in: LISTED_STATUSES };
    }

    if (search) {
      if (/^PB-/i.test(search)) {
        filter.publicId = String(search).trim().toUpperCase();
      } else if (mongoose.Types.ObjectId.isValid(search)) {
        filter._id = search;
      } else {
        const searchAsNumber = Number(search);
        if (!isNaN(searchAsNumber)) {
          filter.orderId = searchAsNumber;
        } else {
          throw new Error("Please search using order Id");
        }
      }
    }

    const skip = (page - 1) * limit;

    const orders = await Order.find(filter, {
      statusHistory: 0,
    })
      .skip(skip)
      .limit(limit)
      .populate("user", { firstName: 1, lastName: 1 })
      .populate("products.productId", { imageURL: 1, name: 1 })
      .sort({ createdAt: -1 });

    const totalAvailableOrders = await Order.countDocuments(filter);

    res.status(200).json({ orders, totalAvailableOrders });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};
// Get Orders List
// Managers only ever see their own product orders; super admins may look up any manager.
const getManagerOrders = async (req, res) => {
  try {
    const managerId = req.user?.role === "manager" ? String(req.user._id) : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(managerId)) throw Error("Invalid ID!!!");
    if (req.user?.role === "manager" && req.params.id && req.params.id !== managerId) {
      return res.status(403).json({ error: "You can only view your own orders." });
    }

    const orders = await managerOrderModel.find({ managerId });
    const totalAvailableOrders = orders.length;

    res.status(200).json({ orders, totalAvailableOrders });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

async function ensurePublicId(find) {
  const order = await Order.findOne(find).select("publicId");
  if (order && !order.publicId) {
    await Order.updateOne({ ...find, publicId: null }, { $set: { publicId: Order.newPublicId() } });
  }
}

// Records a collected COD payment without duplicating an existing success.
async function recordPaymentStatus(order, paymentStatus) {
  if (paymentStatus === "yes") {
    if (await Payment.exists({ order: order._id, status: "success" })) return;
    const promoted = await Payment.findOneAndUpdate(
      { order: order._id, status: "pending" },
      { $set: { status: "success", payment_id: `cod_${uuid.v4()}`, amount: roundMoney(order.totalPrice) } },
      { new: true, runValidators: true }
    );
    if (promoted) return;
    await Payment.create({
      order: order._id,
      payment_id: `cod_${uuid.v4()}`,
      user: order.user,
      status: "success",
      paymentMode: "cashOnDelivery",
      amount: roundMoney(order.totalPrice),
      currency: order.currency,
    });
  }

  if (paymentStatus === "no") {
    if (await Payment.exists({ order: order._id })) return;
    await Payment.create({
      order: order._id,
      user: order.user,
      status: "pending",
      paymentMode: "cashOnDelivery",
      amount: roundMoney(order.totalPrice),
      currency: order.currency,
    });
  }
}

// Updating the status of orders.
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw Error("Invalid ID!!!");
    }
    const find = { _id: id };
    const { description, date, paymentStatus } = req.body;
    const trackingId = typeof req.body.trackingId === "string" ? req.body.trackingId.trim().slice(0, 200) : undefined;
    const status = normalizeStatus(req.body.status);

    if (!ADMIN_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ error: "Choose a valid order status." });
    }

    const current = await Order.findOne(find).select("status");
    if (!current) return res.status(404).json({ error: "No Such Order" });
    const from = normalizeStatus(current.status);
    if (from === "canceled") {
      return res.status(409).json({ error: "Canceled orders cannot be changed." });
    }
    const sameStatus = from === status;
    const allowed = status === "returned" ? canMarkReturned(from) : canTransition(from, status);
    if (!sameStatus && !allowed) {
      return res.status(409).json({ error: `An order cannot move from ${from} to ${status}.` });
    }

    const parsedDeliveryDate = date ? new Date(date) : null;
    const isValidDeliveryDate = parsedDeliveryDate instanceof Date && !isNaN(parsedDeliveryDate.getTime());

    let updated;
    let refund = null;
    if (status === "canceled") {
      // Cancel, restock, release discounts and refund collected payments together.
      const result = await transactionResult((session) => cancelOrderInSession({
        filter: find,
        fromStatuses: [current.status],
        description: typeof description === "string" ? description.slice(0, 1000) : undefined,
      }, session));
      if (!result) return res.status(409).json({ error: "The order changed. Reload and try again." });
      updated = result.order;
      refund = { walletCredit: result.refunded, manualRefundRequired: result.manualRefundRequired };
    } else if (status === "returned" && !sameStatus) {
      // Goods are back: record it and restock together. Money already collected
      // is returned by staff, so flag it rather than moving it here.
      const result = await transactionResult(async (session) => {
        const returned = await Order.findOneAndUpdate(
          { ...find, status: current.status },
          { $set: { status }, $push: { statusHistory: { status, date: new Date() } } },
          { new: true, runValidators: true, session }
        );
        if (!returned) return null;
        await restockOrderLines(returned.products, session);
        const paid = await Payment.exists({ order: returned._id, status: "success" }).session(session);
        return { order: returned, manualRefundRequired: Boolean(paid) };
      });
      if (!result) return res.status(409).json({ error: "The order changed. Reload and try again." });
      updated = result.order;
      refund = { manualRefundRequired: result.manualRefundRequired };
    } else {
      const statusHistoryDate = status === "delivered" && isValidDeliveryDate ? parsedDeliveryDate : new Date();
      const update = {
        $set: {
          status,
          ...(trackingId !== undefined ? { trackingId } : {}),
          ...(isValidDeliveryDate
            ? { deliveryDate: parsedDeliveryDate }
            : status === "delivered" && !sameStatus ? { deliveryDate: new Date() } : {}),
        },
      };
      if (!sameStatus) {
        update.$push = {
          statusHistory: { status, description, trackingId, date: statusHistoryDate },
        };
      }
      if (from === "pending" && status === "processing") {
        await ensurePublicId(find);
      }
      // The status condition rejects a concurrent change made since we read it.
      updated = await Order.findOneAndUpdate({ ...find, status: current.status }, update, {
        new: true,
        runValidators: true,
      });
      if (!updated) return res.status(409).json({ error: "The order changed. Reload and try again." });
    }

    if (!["canceled", "returned"].includes(status)) await recordPaymentStatus(updated, paymentStatus);

    const order = await Order.findOne(find, {
      products: { $slice: 1 },
    })
      .populate("user", { firstName: 1, lastName: 1, email: 1 })
      .populate("products.productId", { imageURL: 1, name: 1 });

    // Build a formatted address string for emails
    const addrObj = order?.address;
    const addressString = addrObj
      ? `${addrObj.firstName || ''} ${addrObj.lastName || ''}, ${addrObj.address || ''}, ${addrObj.city || ''}, ${addrObj.regionState || ''}, ${addrObj.country || ''} - ${addrObj.pinCode || ''}. Ph: ${addrObj.phoneNumber || ''}`
      : '';

    // "Confirm" is the move from pending to processing. Awaited so staff learn
    // whether the customer actually got the order ID.
    let confirmationEmail;
    if (from === "pending" && status === "processing") {
      const to = order?.address?.email || order?.guestEmail || order?.user?.email;
      const site = (process.env.FRONTEND_URL || process.env.CLIENT_URL || "").replace(/\/+$/, "");
      const code = order.publicId || String(order.orderId);
      confirmationEmail = "failed";
      if (to) {
        await sendOrderConfirmedMail(to, {
          customerName: `${order.address?.firstName || ""} ${order.address?.lastName || ""}`.trim(),
          orderCode: code,
          total: `${order.currency || "EUR"} ${order.totalPrice}`,
          trackingLink: site && `${site}/track-order/${encodeURIComponent(code)}`,
        }).then(() => { confirmationEmail = "sent"; })
          .catch((err) => console.error("Failed to send confirmation email", err.message));
      }
    }

    // Send notification emails based on status change (non-blocking)
    try {
      const recipient = order?.user?.email;
      const customerName = `${order?.user?.firstName || ''} ${order?.user?.lastName || ''}`.trim();
      const productsForMail = (order?.products || []).map((p) => ({ name: p.productId?.name || '', quantity: p.quantity, price: p.price }));
      if (recipient && !sameStatus && status === 'shipped') {
        sendOrderShippedMail(
          recipient,
          {
            customerName,
            address: addressString,
            trackingLink: order?.trackingId || '',
            productName: order?.products && order.products[0] ? order.products[0].productId?.name : '',
            orderId: order?.publicId || order?.orderId,
            products: productsForMail,
          }
        ).catch((err) => console.error('Failed to send shipped email', err));
      }

      if (recipient && !sameStatus && status === 'delivered') {
        // Attempt to generate invoice and attach on delivery notification
        try {
          const populatedForInvoice = await Order.findById(order._id).populate('products.productId');
          const pdfBuffer = await generateInvoicePDF(populatedForInvoice);
          sendOrderDeliveredMail(
            recipient,
            {
              customerName,
              orderNumber: order?.publicId || order?.orderId,
              productName: order?.products && order.products[0] ? order.products[0].productId?.name : '',
              address: addressString,
              deliveryDate: new Date().toISOString(),
              products: productsForMail,
            },
            [{ filename: `invoice_${order?.publicId || order?.orderId}.pdf`, content: pdfBuffer }]
          ).catch((err) => console.error('Failed to send delivered email', err));
        } catch (err) {
          console.error('Failed to generate invoice or send delivered email with attachment', err);
          sendOrderDeliveredMail(
            recipient,
            {
              customerName,
              orderNumber: order?.publicId || order?.orderId,
              productName: order?.products && order.products[0] ? order.products[0].productId?.name : '',
              address: addressString,
              deliveryDate: new Date().toISOString(),
              products: productsForMail,
            }
          ).catch((err) => console.error('Failed to send delivered email (no attach)', err));
        }
      }
    } catch (err) {
      console.error('Error while attempting to send order notification emails', err);
    }

    res.status(200).json({ order, ...(refund && { refund }), ...(confirmationEmail && { confirmationEmail }) });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Generating pdf invoices
const generateOrderInvoice = async (req, res) => {
  try {
    const { id } = req.params;

    let find = {};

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
    console.log(error);

    res.status(400).json({ error: error.message, err: "err" });
  }
};

// Get Latest Orders for Dashboard (minimum 5, maximum available)
const getLatestOrders = async (req, res) => {
  try {
    let filter = {};

    filter.status = { $in: LISTED_STATUSES };

    const orders = await Order.find(filter, {
      address: 0,
      statusHistory: 0,
      products: { $slice: 1 },
    })
      .limit(10)
      .populate("user", { firstName: 1, lastName: 1 })
      .populate("products.productId", { imageURL: 1, name: 1 })
      .sort({ createdAt: -1 });

    const totalAvailableOrders = await Order.countDocuments(filter);

    res.status(200).json({ orders, totalAvailableOrders });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Clearing all orders only for testing
const clearOrder = async (req, res) => {
  try {
    const data = await Order.deleteMany({});

    res.status(200).json({ status: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Get count of unread orders (for super admin notification badge)
const getUnreadOrderCount = async (req, res) => {
  try {
    // Count orders where isRead is false OR isRead field doesn't exist (for existing orders)
    const count = await Order.countDocuments({
      $or: [
        { isRead: false },
        { isRead: { $exists: false } }
      ]
    });
    res.status(200).json({ count });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Mark an order as read when admin opens it
const markOrderAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    let find = {};
    if (mongoose.Types.ObjectId.isValid(id)) {
      find._id = id;
    } else {
      find.orderId = id;
    }

    const order = await Order.findOneAndUpdate(
      find,
      { $set: { isRead: true } },
      { new: true }
    );

    if (!order) {
      throw Error("No Such Order");
    }

    res.status(200).json({ success: true, order });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const getPendingOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;

    const filter = { completedOrder: null };
    if (search) {
      filter.$or = [
        { razorpay_order_id: { $regex: new RegExp(escapeRegex(search), "i") } },
        { "payload.guestEmail": { $regex: new RegExp(escapeRegex(search), "i") } },
        { "payload.address.email": { $regex: new RegExp(escapeRegex(search), "i") } },
        { "payload.address.firstName": { $regex: new RegExp(escapeRegex(search), "i") } },
        { "payload.address.lastName": { $regex: new RegExp(escapeRegex(search), "i") } }
      ];
    }

    const skip = (page - 1) * limit;

    const pendingOrdersRaw = await PendingOrder.find(filter)
      .skip(skip)
      .limit(parseInt(limit))
      .populate("user", { firstName: 1, lastName: 1, email: 1 })
      .sort({ createdAt: -1 });

    const productIds = [];
    pendingOrdersRaw.forEach((order) => {
      if (order.payload && order.payload.items && Array.isArray(order.payload.items)) {
        order.payload.items.forEach((item) => {
          if (item.productId && !productIds.includes(item.productId.toString())) {
            productIds.push(item.productId.toString());
          }
        });
      }
    });

    const products = await Product.find(
      { _id: { $in: productIds } },
      { name: 1, price: 1, markup: 1 }
    );

    const productMap = {};
    products.forEach((p) => {
      productMap[p._id.toString()] = p.toObject();
    });

    const pendingOrders = pendingOrdersRaw.map((orderDoc) => {
      const order = orderDoc.toObject();
      if (order.payload && order.payload.items && Array.isArray(order.payload.items)) {
        order.payload.items = order.payload.items.map((item) => {
          if (item.productId && productMap[item.productId.toString()]) {
            return {
              ...item,
              product: productMap[item.productId.toString()],
            };
          }
          return item;
        });
      }
      return order;
    });

    const totalAvailablePendingOrders = await PendingOrder.countDocuments(filter);

    res.status(200).json({ pendingOrders, totalAvailablePendingOrders });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const deletePendingOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await PendingOrder.findOneAndDelete({ _id: id, quote: { $exists: false }, capturedPaymentId: null });
    if (!deleted) {
      return res.status(409).json({ error: "This checkout must be retained for payment reconciliation." });
    }
    res.status(200).json({ success: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const confirmPendingOrder = async (req, res) => {
  const id = req.params.id;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ error: "Checkout record not found." });
  try {
    const { order } = await retryCapturedCheckout(id);
    return res.json({ order });
  } catch (error) {
    if (error instanceof CheckoutError) return res.status(error.status).json({ error: error.message });
    console.error("Could not reconcile captured checkout:", error.message);
    return res.status(503).json({ error: "Payment reconciliation is temporarily unavailable." });
  }
};
module.exports = {
  getOrders,
  getManagerOrders,
  getManagerOrder,
  getLatestOrders,
  clearOrder,
  updateOrderStatus,
  getOrder,
  generateOrderInvoice,
  getUnreadOrderCount,
  markOrderAsRead,
  createManualOrder,
  getPendingOrders,
  deletePendingOrder,
  confirmPendingOrder,
};
