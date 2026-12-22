const Order = require("../../model/orderModel");
const { isBaseCurrency } = require("../../util/baseCurrency");
const mongoose = require("mongoose");
const Payment = require("../../model/paymentModel");
const transactionResult = require("../../util/transactionResult");
const { creditWallet } = require("../../util/orderRefund");
const { sourcesFor, roundMoney } = require("../../util/orderStatus");

class RefundError extends Error {
  constructor(message) {
    super(message);
    this.status = 409;
  }
}

function isValidStatus(status) {
  const validStatusValues = [
    "return request",
    "return approved",
    "return rejected",
    "pickup completed",
    "returned",
  ];

  return validStatusValues.includes(status);
}

// Return count of return orders
const getReturnCount = async (req, res) => {
  try {
    const count = await Order.find(
      {
        status: {
          $in: ["return request"],
        },
      },
      {}
    ).count();

    res.status(200).json({ count });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Get a single return order details
const getReturnOrder = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw Error("Invalid ID!!!");
    }

    const order = await Order.findOne({ _id: id }).populate(
      "products.productId",
      { imageURL: 1, name: 1 }
    );

    if (!order) {
      throw Error("No Such Order");
    }

    res.status(200).json({ order });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Get Return Orders List
const getReturnOrders = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 10 } = req.query;

    let filter = {};

    if (status) {
      if (!isValidStatus(status)) {
        throw Error("Not a valid status");
      }
      filter.status = status;
    } else {
      filter.status = {
        $in: [
          "return request",
          "return approved",
          "return rejected",
          "pickup completed",
          "returned",
        ],
      };
    }

    if (search) {
      filter._id = search;
    }

    const skip = (page - 1) * limit;

    const orders = await Order.find(filter, {
      address: 0,
      statusHistory: 0,
      products: { $slice: 1 },
    })
      .skip(skip)
      .limit(limit)
      .populate("user", { firstName: 1, lastName: 1 })
      .populate("products.productId", { imageURL: 1, name: 1 })
      .sort({ createdAt: -1 });

    res.status(200).json({ orders });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Updating the status of return orders
const updateReturnOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, description, date, reason, refund } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw Error("Invalid ID!!!");
    }

    if (!isValidStatus(status)) {
      return res.status(400).json({ error: "Invalid return status" });
    }

    const wantsRefund = refund === "yes";

    if (wantsRefund) {
      if (status !== "returned") {
        return res.status(400).json({ error: "A refund can only be issued when marking the order as returned." });
      }
      const target = await Order.findById(id).select("currency user");
      if (target && (!target.user || !isBaseCurrency(target.currency))) {
        return res.status(409).json({ error: "Reconcile this refund with the original payment provider. A store wallet credit is unavailable." });
      }
    }

    const statusUpdate = {
      $set: {
        status,
      },
      $push: {
        statusHistory: {
          status,
          description,
          date: date && !isNaN(new Date(date).getTime()) ? new Date(date) : new Date(),
          ...(reason ? { reason } : {}),
        },
      },
    };

    let updatedOrder;

    if (wantsRefund) {
      // Refund exactly once: the order must move pickup completed -> returned,
      // and the payment must move success -> refunded, all in one transaction.
      // A double-click, retry, or an already-refunded/cancelled order matches
      // neither condition and is rejected without crediting the wallet.
      updatedOrder = await transactionResult(async (session) => {
        const returned = await Order.findOneAndUpdate(
          { _id: id, status: "pickup completed" },
          statusUpdate,
          { new: true, runValidators: true, session }
        );
        if (!returned) {
          throw new RefundError("Refunds can only be issued once, after pickup is completed.");
        }

        const payment = await Payment.findOneAndUpdate(
          { order: id, status: "success" },
          { $set: { status: "refunded" } },
          { session }
        );
        if (!payment) {
          throw new RefundError("This order has no captured payment to refund, or it was already refunded.");
        }

        await creditWallet(
          {
            userId: returned.user,
            amount: roundMoney(returned.totalPrice),
            description: description || "Return Refund",
            orderId: returned._id,
          },
          session
        );

        return returned;
      });
    } else {
      // Follow the return workflow: request -> approved/rejected,
      // approved -> pickup completed -> returned.
      updatedOrder = await Order.findOneAndUpdate(
        { _id: id, status: { $in: sourcesFor(status) } },
        statusUpdate,
        { new: true, runValidators: true }
      );
      if (!updatedOrder) {
        const exists = await Order.exists({ _id: id });
        if (exists) return res.status(409).json({ error: `This order cannot be moved to "${status}" from its current status.` });
      }
    }

    if (!updatedOrder) {
      throw Error("Something went wrong");
    }

    const order = await Order.findById(id, {
      address: 0,
      products: { $slice: 1 },
    })
      .populate("user", { firstName: 1, lastName: 1 })
      .populate("products.productId", { imageURL: 1, name: 1 });

    res.status(200).json({ order });
  } catch (error) {
    res.status(error.status || 400).json({ error: error.message });
  }
};

module.exports = {
  getReturnCount,
  getReturnOrders,
  updateReturnOrderStatus,
  getReturnOrder,
};
