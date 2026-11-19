import axios from "axios";
import toast from "react-hot-toast";
import { URL } from "@/Common/api";

const transfers = new Map();
const notices = new Map();

function snapshot(key) {
  const raw = localStorage.getItem(key);
  try {
    const rows = JSON.parse(raw || "[]");
    return { key, raw, rows: Array.isArray(rows) ? rows : [] };
  } catch {
    return { key, raw, rows: [] };
  }
}

function keepRemaining(source, rejected) {
  if (localStorage.getItem(source.key) !== source.raw) return;
  const remaining = source.rows.filter((_, index) => index >= 100 || rejected.includes(index));
  if (remaining.length) localStorage.setItem(source.key, JSON.stringify(remaining));
  else localStorage.removeItem(source.key);
}

export function transferGuestShopping(user) {
  if (user?.role !== "user" || !user._id) return Promise.resolve();
  if (transfers.has(user._id)) return transfers.get(user._id);

  const transfer = (async () => {
    const cart = snapshot("guest_cart");
    const wishlist = snapshot("guest_wishlist");
    if (!cart.rows.length && !wishlist.rows.length) return;
    const signature = JSON.stringify([cart.raw, wishlist.raw]);
    if (notices.get(user._id) === signature) return;

    const { data } = await axios.post(`${URL}/user/shopping-lists/merge`, {
      accountId: user._id,
      cartItems: cart.rows.slice(0, 100).map(item => ({
        product: item?.product?._id || item?.product,
        quantity: Number(item?.quantity),
        attributes: item?.attributes,
      })),
      wishlistItems: wishlist.rows.slice(0, 100).map(item => item?.product?._id || item?.product),
    }, { withCredentials: true, timeout: 15000 });

    keepRemaining(cart, data.cartRejected);
    keepRemaining(wishlist, data.wishlistRejected);
    if (data.cartRejected.length || data.wishlistRejected.length || cart.rows.length > 100 || wishlist.rows.length > 100) {
      notices.set(user._id, JSON.stringify([snapshot(cart.key).raw, snapshot(wishlist.key).raw]));
      toast("Some guest selections stayed on this device because they’re unavailable or exceeded a transfer limit.");
    }
  })().finally(() => transfers.delete(user._id));

  transfers.set(user._id, transfer);
  return transfer;
}
