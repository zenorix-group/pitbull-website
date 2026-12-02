const Products = require("../model/productModel");
const Wallet = require("../model/walletModel");
const Counter = require("../model/counterModel");

// Credits a wallet refund inside an existing transaction session.
// Uses the same atomic counter as payWithWallet so concurrent refunds never
// produce duplicate transaction ids.
async function creditWallet({ userId, amount, description, orderId }, session) {
  const counter = await Counter.findOneAndUpdate(
    { model: "Wallet" },
    [{ $set: { field: "transaction_id", count: { $add: [{ $ifNull: ["$count", 1000] }, 2] } } }],
    { upsert: true, new: true, session, setDefaultsOnInsert: false }
  );

  return Wallet.findOneAndUpdate(
    { user: userId },
    {
      $inc: { balance: amount },
      $push: {
        transactions: {
          transaction_id: counter.count,
          amount,
          type: "credit",
          description: description || "Refund",
          order: orderId,
        },
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true, session }
  );
}

// Puts the quantities of an order's lines back into stock, including the
// size/variant option quantities that checkout decremented.
async function restockOrderLines(lines, session) {
  for (const line of lines) {
    const productId = line.productId?._id || line.productId;
    const quantity = Number(line.quantity) || 0;
    if (!productId || quantity <= 0) continue;

    const product = await Products.findById(productId).session(session);
    if (!product) continue;

    product.stockQuantity = (Number(product.stockQuantity) || 0) + quantity;

    const attributes = line.attributes instanceof Map
      ? [...line.attributes.entries()]
      : Object.entries(line.attributes || {});
    for (const [name, value] of attributes) {
      const option = product.attributes.find((a) => a.name === name && a.value === value);
      if (option && Number.isFinite(option.quantity)) option.quantity += quantity;
    }

    // Only adjust stock-driven statuses; never republish a draft/hidden product.
    if (["published", "low quantity", "out of stock"].includes(product.status)) {
      product.status = product.stockQuantity === 0
        ? "out of stock"
        : product.stockQuantity <= 5 ? "low quantity" : "published";
    }

    await product.save({ session, validateModifiedOnly: true });
  }
}

module.exports = { creditWallet, restockOrderLines };
