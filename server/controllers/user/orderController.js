const jwt = require("jsonwebtoken");
const Cart = require("../../model/cartModel");
const { isCouponAvailable } = require("../../util/couponAvailability");
const mongoose = require("mongoose");
const Address = require("../../model/addressModel");
const Order = require("../../model/orderModel");
const Products = require("../../model/productModel");
const Payment = require("../../model/paymentModel");
const uuid = require("uuid");
const Wallet = require("../../model/walletModel");
const Coupon = require("../../model/couponModel");
const { generateInvoicePDF } = require("../Common/invoicePDFGenFunctions");
const Counter = require("../../model/counterModel");
const managerOrderModel = require("../../model/managerOrderModel");
const { sendOrderPlacedMail, sendAdminOrderNotification, sendOrderCancelledMail, sendReturnRequestMail, sendAdminOrderCancelledMail, sendAdminReturnRequestMail } = require("../../util/mailFunction");
const { getShippingCharge } = require("../../utils/shippingCharges");

// // Just the function increment or decrement product count
// const updateProductList = async (id, count) => {
//   const product = await Products.findOne({ _id: id });

//   if (count < 0) {
//     if (product.stockQuantity - count * -1 < 0) {
//       throw Error(`${product.name} doesn\'t have ${count} stock`);
//     }
//   }

//   const updateProduct = await Products.findByIdAndUpdate(
//     id,
//     {
//       $inc: { stockQuantity: count },
//     },
//     { new: true }
//   );

//   if (
//     parseInt(updateProduct.stockQuantity) < 5 &&
//     parseInt(updateProduct.stockQuantity) > 0
//   ) {
//     await Products.findByIdAndUpdate(id, {
//       $set: { status: "low quantity" },
//     });
//   }

//   if (parseInt(updateProduct.stockQuantity) === 0) {
//     await Products.findByIdAndUpdate(id, {
//       $set: { status: "out of stock" },
//     });
//   }

//   if (parseInt(updateProduct.stockQuantity) > 5) {
//     await Products.findByIdAndUpdate(id, {
//       $set: { status: "published" },
//     });
//   }
// };
const updateProductList = async (id, count, attributes) => {
  const product = await Products.findById(id);

  if (!product) {
    throw new Error("Product not found");
  }

  // If decrementing, check for attribute quantities
  if (count < 0) {
    // Check that attributes is a Map and has entries
    if (attributes instanceof Map && attributes.size > 0) {
      for (let [key, value] of attributes) { // Destructure the Map
        const attribute = product.attributes.find(a => a.name === key && a.value === value);
        if (attribute) {
          if (attribute.quantity < Math.abs(count)) {
            throw new Error(`${product.name} doesn't have enough stock for ${key}: ${value}`);
          }
        } else {
          throw new Error(`Attribute ${key}: ${value} not found for ${product.name}`);
        }
      }
    }
    // If attributes is an empty Map or not provided, we still allow the operation
    // This handles products that don't have attributes or have simple stock management
  }

  // Update product stock quantity
  const updateProduct = await Products.findByIdAndUpdate(
    id,
    {
      $inc: { stockQuantity: count },
    },
    { new: true }
  );

  // Handle status updates based on stock quantity
  if (parseInt(updateProduct.stockQuantity) < 5 && parseInt(updateProduct.stockQuantity) > 0) {
    await Products.findByIdAndUpdate(id, {
      $set: { status: "low quantity" },
    });
  }

  if (parseInt(updateProduct.stockQuantity) === 0) {
    await Products.findByIdAndUpdate(id, {
      $set: { status: "out of stock" },
    });
  }

  if (parseInt(updateProduct.stockQuantity) > 5) {
    await Products.findByIdAndUpdate(id, {
      $set: { status: "published" },
    });
  }

  // If decrementing, also update the attribute quantities
  if (count < 0) {
    for (let [key, value] of attributes) { // Destructure the Map
      await Products.findOneAndUpdate(
        { _id: id, "attributes.name": key, "attributes.value": value },
        {
          $inc: { "attributes.$.quantity": count }, // count is negative here
        }
      );
    }
  }

  return updateProduct; // Return the updated product
};



// Creating an order
const createOrder = async (req, res) => {
  try {
    const token = req.cookies.user_token;

    const { _id } = jwt.verify(token, process.env.SECRET);

    if (!mongoose.Types.ObjectId.isValid(_id)) {
      throw Error("Invalid ID!!!");
    }

    const { address, paymentMode, notes } = req.body;

    if (paymentMode === "cashOnDelivery") {
      return res.status(400).json({ error: "Cash on Delivery is currently unavailable." });
    }

    const addressData = await Address.findOne({ _id: address, user: _id });
    if (!addressData) throw new Error("Select a delivery address from your account.");

    const cart = await Cart.findOne({ user: _id }).populate("items.product", {
      name: 1,
      price: 1,
      markup: 1,
    });

    if (cart && cart.appliedCoupons && cart.appliedCoupons.length > 0) {
      const Coupon = require("../../model/couponModel");
      const currentDate = new Date();

      for (const applied of cart.appliedCoupons) {
        const appliedCoupon = await Coupon.findById(applied.coupon);
        let isValid = true;

        if (appliedCoupon) {
          if (!isCouponAvailable(appliedCoupon, currentDate)) {
            isValid = false;
          } else if (appliedCoupon.isFirstOrder) {
            const User = require("../../model/userModel");
            const user = await User.findById(_id);
            const existingOrder = await Order.findOne({ user: _id, status: { $ne: "canceled" } });
            if (existingOrder || (user && (user.hasPlacedFirstOrder || user.firstOrderOfferUsed))) {
              isValid = false;
            }
          }

          if (isValid) {
            const hasApplicableProducts = appliedCoupon.applicableProducts && appliedCoupon.applicableProducts.length > 0;
            let applicableSum = 0;
            let hasMatchingProduct = false;

            cart.items.forEach((item) => {
              if (item.product) {
                const isApplicable = !hasApplicableProducts || appliedCoupon.applicableProducts.some(
                  (pId) => pId.toString() === item.product._id.toString()
                );
                if (isApplicable) {
                  applicableSum += item.product.price * item.quantity;
                  hasMatchingProduct = true;
                }
              }
            });

            if (hasApplicableProducts && !hasMatchingProduct) {
              isValid = false;
            } else if (applicableSum < appliedCoupon.minimumPurchaseAmount) {
              isValid = false;
            }
          }
        } else {
          isValid = false;
        }

        if (!isValid) {
          cart.appliedCoupons = cart.appliedCoupons.filter(c => c.code !== applied.code);
          cart.items.forEach(item => {
            if (item.appliedCouponCode === applied.code) {
              item.discount = 0;
              item.appliedCouponCode = null;
            }
          });
          cart.discount = cart.appliedCoupons.reduce((sum, c) => sum + c.discount, 0);
          await cart.save();
          throw Error(`Voucher code "${applied.code}" is no longer valid. Please checkout again.`);
        }
      }
    }
    console.log("cart");
    console.log(cart);
    let sum = 0;
    let totalQuantity = 0;

    cart.items.map(async (item) => {
      sum = sum + item.product.price * item.quantity;
      totalQuantity = totalQuantity + item.quantity;
    });

    // let sumWithTax = parseInt(sum + sum * 0.08);
    let sumWithTax = sum; // No tax
    if (cart.discount && cart.type === "percentage") {
      const discountAmount = (sum * cart.discount) / 100;
      sumWithTax -= discountAmount;
    } else if (cart.discount) {
      sumWithTax -= cart.discount;
    }

    // Calculate shipping charge based on delivery pin code
    const shippingCharge = getShippingCharge(addressData ? addressData.pinCode : null, sum);
    sumWithTax += shippingCharge;

    const products = cart.items.map((item) => ({
      productId: item.product._id,
      quantity: item.quantity,
      totalPrice: item.product.price,
      price: item.product.price,
      markup: item.product.markup || 0,
      attributes: item.attributes || new Map(), // Ensure attributes is always a Map
      discount: item.discount || 0,
      appliedCouponCode: item.appliedCouponCode || null,
    }));

    let orderData = {
      user: _id,
      address: addressData,
      products: products,
      subTotal: sum,
      shipping: shippingCharge,
      tax: 0, // No tax
      totalPrice: sumWithTax,
      paymentMode,
      totalQuantity,
      statusHistory: [
        {
          status: "pending",
        },
      ],
      ...(notes ? { notes } : {}),
      discount: cart.discount || 0,
      appliedCoupons: cart.appliedCoupons || [],
      couponCode: (cart.appliedCoupons || []).map(c => c.code).join(", ") || undefined,
    };

    cart.items.map(async (item) => {
      console.log("item");
      console.log(item);
      const product = await Products.findOne({
        _id: item.product._id.toString(),
      });
      console.log(product);

      if (product && product.managerId) {
        // Create an order for the product

        const newOrder = {
          managerId: product.managerId,
          productId: product._id,
          productName: product.name,
          quantity: item.quantity,
          price: item.product.price,
          totalPrice: item.product.price * item.quantity,
          orderDate: new Date(),
          status: "pending", // Initial status for the order
        };

        // Save the order to the database
        const order = await managerOrderModel.create(newOrder);
        console.log("manager order");
        console.log(order);
      }

      sum = sum + item.product.price * item.quantity;
      totalQuantity = totalQuantity + item.quantity;
    });

    const updateProductPromises = products.map((item) => {
      return updateProductList(item.productId, -item.quantity, item.attributes);
    });

    await Promise.all(updateProductPromises);
    console.log("orderData");
    console.log(orderData);

    const order = await Order.create(orderData);

    if (order) {
      await Cart.findByIdAndDelete(cart._id);
      const User = require("../../model/userModel");
      await User.findByIdAndUpdate(_id, {
        $set: {
          hasPlacedFirstOrder: true,
          firstOrderOfferUsed: true,
        }
      });
    }

    // Try to send confirmation email to user (non-blocking) and attach invoice
    try {
      const populated = await Order.findById(order._id)
        .populate("user", { firstName: 1, lastName: 1, email: 1, phoneNumber: 1 })
        .populate("products.productId", { name: 1, price: 1, markup: 1, gstPercent: 1, hsnCode: 1, batchNo: 1, expiryDate: 1 });
      const userEmail = populated?.user?.email;
      const customerName = `${populated?.user?.firstName || ''} ${populated?.user?.lastName || ''}`.trim();

      const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
      const productsForMail = (populated.products || []).map((p) => ({
        name: p.productId?.name || '',
        quantity: p.quantity,
        price: p.price
      }));
      const orderNumber = populated.orderId || populated._id;
      const totalPrice = populated.totalPrice || '';
      const addressString = populated.address ?
        `${populated.address.firstName || ''} ${populated.address.lastName || ''}, ${populated.address.address || ''}, ${populated.address.city || ''}, ${populated.address.regionState || ''}, ${populated.address.country || ''} - ${populated.address.pinCode || ''}. Ph: ${populated.address.phoneNumber || ''}` :
        'Address not available';

      // Send to Admin
      sendAdminOrderNotification(adminEmail, {
        customerName: customerName || 'Customer',
        orderNumber,
        totalPrice,
        products: productsForMail,
        address: addressString
      }).catch((err) => console.error('Failed to send admin order notification', err));

      if (userEmail) {
        try {
          // generate invoice PDF and attach
          const pdfBuffer = await generateInvoicePDF(populated);

          sendOrderPlacedMail(
            userEmail,
            {
              customerName: customerName || 'Customer',
              orderNumber,
              totalPrice,
              products: productsForMail,
              address: addressString,
            },
            [{ filename: `invoice_${orderNumber}.pdf`, content: pdfBuffer }]
          ).catch((err) => console.error('Failed to send order-placed email', err));
        } catch (err) {
          console.error('Failed to generate invoice or send order-placed email:', err);
          // Still attempt to send without attachment
          sendOrderPlacedMail(userEmail, {
            customerName: customerName || 'Customer',
            orderNumber,
            totalPrice,
            products: productsForMail,
            address: addressString,
          }).catch((err) => console.error('Failed to send order-placed email (no attach)', err));
        }
      }
    } catch (err) {
      console.error('Failed to trigger order-placed email:', err);
    }

    // When payment is done using wallet reducing the wallet and creating payment
    if (paymentMode === "myWallet") {
      let counter = await Counter.findOne({
        model: "Wallet",
        field: "transaction_id",
      });

      // Checking if order counter already exist
      if (counter) {
        counter.count += 1;
        await counter.save();
      } else {
        counter = await Counter.create({
          model: "Wallet",
          field: "transaction_id",
        });
      }

      const exists = await Wallet.findOne({ user: _id });
      if (!exists) {
        throw Error("No Wallet where found");
      }

      await Payment.create({
        order: order._id,
        payment_id: `wallet_${uuid.v4()}`,
        user: _id,
        status: "success",
        paymentMode: "myWallet",
      });

      let wallet = {};
      if (exists) {
        wallet = await Wallet.findByIdAndUpdate(exists._id, {
          $inc: {
            balance: -sumWithTax,
          },
          $push: {
            transactions: {
              transaction_id: counter.count + 1,
              amount: sumWithTax,
              type: "debit",
              description: "Product Ordered",
              order: order._id,
            },
          },
        });
      }
    }

    if (cart.appliedCoupons && cart.appliedCoupons.length > 0) {
      for (const applied of cart.appliedCoupons) {
        await Coupon.findOneAndUpdate(
          { _id: applied.coupon },
          {
            $inc: { used: 1 },
          }
        );
      }
    }

    res.status(200).json({ order });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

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
    const { reason } = req.body;

    const find = { user: req.user._id };

    if (mongoose.Types.ObjectId.isValid(id)) {
      find._id = id;
    } else {
      find.orderId = id;
    }

    const orderDetails = await Order.findOne(find).populate("products.productId").populate("user", "email firstName lastName");
    if (!orderDetails) return res.status(404).json({ error: "Order not found." });
    if (orderDetails.currency && orderDetails.currency !== "INR") {
      return res.status(409).json({ error: "Contact store support to cancel this order and arrange a refund in the original currency." });
    }

    // Do not allow cancellation if order has already been shipped or beyond
    const nonCancellableStatuses = [
      "shipped",
      "delivered",
      "cancelled",
      "canceled",
      "return request",
      "return approved",
      "pickup completed",
      "returned",
    ];

    if (orderDetails && nonCancellableStatuses.includes(orderDetails.status)) {
      return res.status(400).json({ error: "Order cannot be cancelled after it has been shipped." });
    }

    const products = orderDetails.products.map((item) => ({
      productId: item.productId._id,
      quantity: item.quantity,
      attributes: item.attributes || new Map(), // Ensure attributes is always a Map
    }));

    const updateProductPromises = products.map((item) => {
      return updateProductList(item.productId, item.quantity, item.attributes);
    });

    await Promise.all(updateProductPromises);

    const order = await Order.findOneAndUpdate(
      find,
      {
        $set: {
          status: "canceled",
        },
        $push: {
          statusHistory: {
            status: "canceled",
            date: Date.now(),
            reason: reason,
          },
        },
      },
      { new: true }
    );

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
          orderNumber: orderDetails?.orderId || orderDetails?._id,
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
        orderNumber: orderDetails?.orderId || orderDetails?._id,
        customerName: `${orderDetails?.user?.firstName || ''} ${orderDetails?.user?.lastName || ''}`.trim(),
        productName: orderDetails?.products?.[0]?.productId?.name || '',
        cancellationDate: new Date().toISOString(),
        reason,
      });
    } catch (err) {
      console.error('Failed to send admin cancellation email', err);
    }

    if (order.paymentMode !== "cashOnDelivery") {
      const token = req.cookies.user_token;

      const { _id } = jwt.verify(token, process.env.SECRET);

      if (!mongoose.Types.ObjectId.isValid(_id)) {
        throw Error("Invalid ID!!!");
      }
      // Adding the refund to wallet of user.

      await Payment.findOneAndUpdate(
        { order: order._id },
        {
          $set: {
            status: "refunded",
          },
        }
      );

      let counter = await Counter.findOne({
        model: "Wallet",
        field: "transaction_id",
      });

      // Checking if order counter already exist
      if (counter) {
        counter.count += 1;
        await counter.save();
      } else {
        counter = await Counter.create({
          model: "Wallet",
          field: "transaction_id",
        });
      }

      let wallet = {};
      const exists = await Wallet.findOne({ user: _id });
      if (exists) {
        wallet = await Wallet.findByIdAndUpdate(exists._id, {
          $inc: {
            balance: order.totalPrice,
          },
          $push: {
            transactions: {
              transaction_id: counter.count + 1,
              amount: order.totalPrice,
              type: "credit",
              description: "Order Cancellation Refund",
              order: order._id,
            },
          },
        });
      } else {
        wallet = await Wallet.create({
          user: _id,
          balance: order.totalPrice,
          transactions: [
            {
              transaction_id: counter.count + 1,
              amount: order.totalPrice,
              type: "credit",
              description: "Order Cancellation Refund",
              order: order._id,
            },
          ],
        });
      }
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
          orderNumber: order?.orderId || order?._id,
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
        orderNumber: order?.orderId || order?._id,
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

// Buy Now function

const buyNow = async (req, res) => {
  try {
    const { address, paymentMode, notes, quantity } = req.body;

    if (paymentMode === "cashOnDelivery") {
      return res.status(400).json({ error: "Cash on Delivery is currently unavailable." });
    }

    // User Id
    const token = req.cookies.user_token;

    const { _id } = jwt.verify(token, process.env.SECRET);

    if (!mongoose.Types.ObjectId.isValid(_id)) {
      throw Error("Invalid ID!!!");
    }
    // Product ID
    const { id } = req.params;

    const product = await Products.findOne({ _id: id });
    if (!product) {
      throw Error("No product were found with this id");
    }

    if (quantity > product.stockQuantity) {
      throw Error("Insufficient Quantity");
    }

    const sum = product.price * quantity;
    // const sumWithTax = parseInt(sum + sum * 0.08);

    // Request Body

    const addressData = await Address.findOne({ _id: address, user: _id });
    if (!addressData) {
      throw Error("Address cannot be found");
    }

    // Calculate shipping charge based on delivery pin code
    const shippingCharge = getShippingCharge(addressData.pinCode, sum);
    let sumWithTax = parseInt(sum) + shippingCharge;

    let appliedCoupon = null;
    let discountAmount = 0;
    if (req.body.couponCode) {
      const Coupon = require("../../model/couponModel");
      const currentDate = new Date();
      const coupon = await Coupon.findOne({
        code: { $regex: new RegExp(`^${req.body.couponCode.trim()}$`, "i") },
      });

      if (!coupon) {
        throw Error("Coupon not found!!");
      }

      if (!coupon.isActive) throw Error("Coupon is inactive");
      if (coupon.startDate && new Date(coupon.startDate) > currentDate) throw Error("This promotion has not started yet");
      if (coupon.expirationDate && new Date(coupon.expirationDate) <= currentDate) throw Error("Coupon has expired");
      if (Number(coupon.maximumUses) > 0 && coupon.used >= coupon.maximumUses) throw Error("Coupon Usage Limit Reached");

      if (coupon.isFirstOrder) {
        const User = require("../../model/userModel");
        const user = await User.findById(_id);
        const existingOrder = await Order.findOne({ user: _id, status: { $ne: "canceled" } });
        if (existingOrder || (user && (user.hasPlacedFirstOrder || user.firstOrderOfferUsed))) {
          throw Error("This coupon is only valid for your first order!");
        }
      }

      // Check product restrictions in buyNow
      const hasApplicableProducts = coupon.applicableProducts && coupon.applicableProducts.length > 0;
      if (hasApplicableProducts) {
        const isApplicable = coupon.applicableProducts.some(
          (pId) => pId.toString() === product._id.toString()
        );
        if (!isApplicable) {
          throw Error("This coupon is not applicable to the selected product.");
        }
      }

      if (sum < coupon.minimumPurchaseAmount) {
        throw Error(`Coupon Minimum Purchase Amount of ₹${coupon.minimumPurchaseAmount} is not reached`);
      }

      appliedCoupon = coupon;
      if (coupon.type === "percentage") {
        discountAmount = (sum * coupon.value) / 100;
      } else {
        discountAmount = Math.min(coupon.value, sum);
      }
      sumWithTax -= discountAmount;
    }

    let products = [];

    products.push({
      productId: product._id,
      quantity: quantity,
      totalPrice: product.price,
      price: product.price,
      markup: product.markup,
    });

    let orderData = {
      user: _id,
      address: addressData,
      products: products,
      subTotal: sum,
      shipping: shippingCharge,
      tax: 0, // No tax
      totalPrice: sumWithTax,
      paymentMode,
      totalQuantity: quantity,
      statusHistory: [
        {
          status: "pending",
        },
      ],
      ...(notes ? { notes } : {}),
      ...(appliedCoupon ? {
        coupon: appliedCoupon._id,
        couponCode: appliedCoupon.code,
        discount: discountAmount,
        couponType: appliedCoupon.type,
      } : {}),
    };

    await updateProductList(id, -quantity, new Map());

    const order = await Order.create(orderData);

    if (order) {
      const User = require("../../model/userModel");
      await User.findByIdAndUpdate(_id, {
        $set: {
          hasPlacedFirstOrder: true,
          firstOrderOfferUsed: true,
        }
      });
    }

    if (appliedCoupon) {
      const Coupon = require("../../model/couponModel");
      await Coupon.findOneAndUpdate(
        { _id: appliedCoupon._id },
        {
          $inc: { used: 1 },
        }
      );
    }

    // Try to send confirmation email (non-blocking)
    try {
      const populated = await Order.findById(order._id)
        .populate("user", { firstName: 1, lastName: 1, email: 1, phoneNumber: 1 })
        .populate("products.productId", { name: 1, price: 1, gstPercent: 1, hsnCode: 1, batchNo: 1, expiryDate: 1 });
      const userEmail = populated?.user?.email;
      const customerName = `${populated?.user?.firstName || ''} ${populated?.user?.lastName || ''}`.trim();

      const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
      const productsForMail = (populated.products || []).map((p) => ({
        name: p.productId?.name || '',
        quantity: p.quantity,
        price: p.price
      }));
      const orderNumber = populated.orderId || populated._id;
      const totalPrice = populated.totalPrice || '';
      const addressString = populated.address ?
        `${populated.address.firstName || ''} ${populated.address.lastName || ''}, ${populated.address.address || ''}, ${populated.address.city || ''}, ${populated.address.regionState || ''}, ${populated.address.country || ''} - ${populated.address.pinCode || ''}. Ph: ${populated.address.phoneNumber || ''}` :
        'Address not available';

      // Send to Admin
      sendAdminOrderNotification(adminEmail, {
        customerName: customerName || 'Customer',
        orderNumber,
        totalPrice,
        products: productsForMail,
        address: addressString
      }).catch((err) => console.error('Failed to send admin order notification', err));

      if (userEmail) {
        try {
          const pdfBuffer = await generateInvoicePDF(populated);
          sendOrderPlacedMail(
            userEmail,
            {
              customerName: customerName || 'Customer',
              orderNumber,
              totalPrice,
              products: productsForMail,
              address: addressString,
            },
            [{ filename: `invoice_${orderNumber}.pdf`, content: pdfBuffer }]
          ).catch((err) => console.error('Failed to send order-placed email', err));
        } catch (err) {
          console.error('Failed to generate invoice or send order-placed email:', err);
          sendOrderPlacedMail(userEmail, {
            customerName: customerName || 'Customer',
            orderNumber,
            totalPrice,
            products: productsForMail,
            address: addressString,
          }).catch((err) => console.error('Failed to send order-placed email (no attach)', err));
        }
      }
    } catch (err) {
      console.error('Failed to trigger order emails in buyNow:', err);
    }

    // When payment is done using wallet reducing the wallet and creating payment
    if (paymentMode === "myWallet") {
      const exists = await Wallet.findOne({ user: _id });
      if (!exists) {
        throw Error("No Wallet where found");
      }

      await Payment.create({
        order: order._id,
        payment_id: `wallet_${uuid.v4()}`,
        user: _id,
        status: "success",
        paymentMode: "myWallet",
      });

      let counter = await Counter.findOne({
        model: "Wallet",
        field: "transaction_id",
      });

      // Checking if order counter already exist
      if (counter) {
        counter.count += 1;
        await counter.save();
      } else {
        counter = await Counter.create({
          model: "Wallet",
          field: "transaction_id",
        });
      }

      let wallet = {};
      if (exists) {
        wallet = await Wallet.findByIdAndUpdate(exists._id, {
          $inc: {
            balance: -sumWithTax,
          },
          $push: {
            transactions: {
              transaction_id: counter.count + 1,
              amount: sumWithTax,
              type: "debit",
              description: "Product Ordered",
              order: order._id,
            },
          },
        });
      }
    }

    res.status(200).json({ order });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

module.exports = {
  createOrder,
  getOrders,
  getOrder,
  cancelOrder,
  requestReturn,
  generateOrderInvoice,
  orderCount,
  buyNow,
};
