const Cart = require("../model/cartModel");
const Wishlist = require("../model/wishlistModel");
const { catalogLines, parseLine, maxLines } = require("./checkoutQuote");
const { CheckoutError } = require("./storeMarkets");

function sameOptions(left, right) {
  const a = left instanceof Map ? Object.fromEntries(left) : left || {};
  const b = right instanceof Map ? Object.fromEntries(right) : right || {};
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && a[key] === b[key]);
}

async function findOrStartList(Model, user, session) {
  return await Model.findOne({ user }).session(session) || new Model({ _id: user, user });
}

async function checkCartSelection(cart, candidate, quantity) {
  const related = cart.items.filter(item => item !== candidate && String(item.product) === String(candidate.product))
    .map(item => ({ product: item.product, quantity: item.quantity, attributes: item.attributes }));
  await catalogLines([...related, { product: candidate.product, quantity, attributes: candidate.attributes }], 1);
}

async function addCartSelection(cart, input, keepHigherQuantity = false) {
  const selection = parseLine(input);
  const existing = cart.items.find(item => String(item.product) === selection.productId && sameOptions(item.attributes, selection.attributes));
  const quantity = existing
    ? keepHigherQuantity ? Math.max(existing.quantity, selection.quantity) : existing.quantity + selection.quantity
    : selection.quantity;
  if (existing && keepHigherQuantity && quantity === existing.quantity) return;
  if (!existing && cart.items.length >= maxLines) throw new CheckoutError("Your cart has reached 100 product selections.");
  const line = existing || { product: selection.productId, attributes: selection.attributes };
  await checkCartSelection(cart, line, quantity);
  if (existing) existing.quantity = quantity;
  else cart.items.push({ ...line, quantity });
}

module.exports = { Cart, Wishlist, findOrStartList, checkCartSelection, addCartSelection, sameOptions };
