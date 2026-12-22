import { createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import { commonReduxRequest, URL } from "@common/api";
import { appJson } from "@common/configurations";
import { transferGuestShopping } from "@/lib/transferGuestShopping";

// Guest carts keep a product snapshot in localStorage. Refresh price and stock from the
// public product endpoint so the cart does not show prices from when the item was added.
// The checkout quote is still computed server-side; this only keeps the cart display current.
const freshFields = ["price", "stockQuantity", "status", "name", "imageURL", "attributes", "markup", "offer"];
const productCache = new Map(); // id -> { at, product }; avoids refetching on every quantity click

async function latestProduct(id) {
  const cached = productCache.get(id);
  if (cached && Date.now() - cached.at < 60000) return cached.product;
  const { data } = await axios.get(`${URL}/user/product/${encodeURIComponent(id)}`, { withCredentials: true, timeout: 6000 });
  if (data?.product) productCache.set(id, { at: Date.now(), product: data.product });
  return data?.product || null;
}

async function refreshGuestItems(items) {
  const ids = [...new Set(items.map((item) => item.product?._id).filter(Boolean))];
  if (!ids.length) return items;
  const results = await Promise.allSettled(ids.map(latestProduct));
  const latest = new Map();
  results.forEach((result, index) => {
    if (result.status === "fulfilled" && result.value) latest.set(ids[index], result.value);
  });
  if (!latest.size) return items;
  const refreshed = items.map((item) => {
    const product = latest.get(item.product?._id);
    if (!product) return item;
    const updates = Object.fromEntries(freshFields.filter((key) => product[key] !== undefined).map((key) => [key, product[key]]));
    return { ...item, product: { ...item.product, ...updates } };
  });
  try {
    // No guest_cart_updated event here: listeners re-run getCart, which would loop.
    localStorage.setItem("guest_cart", JSON.stringify(refreshed));
  } catch {
    // Storage full or unavailable; still show refreshed values.
  }
  return refreshed;
}

const lineQuery = (itemId) => itemId ? `?itemId=${encodeURIComponent(itemId)}` : "";

// Fetching whole cart
export const getCart = createAsyncThunk(
  "cart/getCart",
  async (_arg, { rejectWithValue, getState }) => {
    const token = null; // Guest-only store: the cart and wishlist live in this browser, never on a member account.
    if (!token) {
      try {
        const raw = localStorage.getItem("guest_cart");
        const parsed = raw ? JSON.parse(raw) : [];
        const items = await refreshGuestItems(Array.isArray(parsed) ? parsed : []);
        return { cart: { items, _id: "", discount: 0, type: "", couponCode: "" } };
      } catch (e) {
        return { cart: { items: [] } };
      }
    }

    try {
      await transferGuestShopping(getState().user.user);
    } catch (error) {
      return rejectWithValue(error.response?.data?.error || "Your guest cart could not be transferred. Try again.");
    }
    return commonReduxRequest(
      "get",
      `/user/cart`,
      {},
      appJson,
      rejectWithValue
    );
  }
);

// Deleting whole cart
export const deleteEntireCart = createAsyncThunk(
  "cart/deleteEntireCart",
  async (id, { rejectWithValue }) => {
    const token = null; // Guest-only store: the cart and wishlist live in this browser, never on a member account.
    if (!token) {
      try {
        localStorage.removeItem("guest_cart");
        try { window.dispatchEvent(new Event('guest_cart_updated')); } catch (e) {}
        return { message: "Guest cart cleared" };
      } catch (e) {
        return rejectWithValue("Failed to clear guest cart");
      }
    }

    return commonReduxRequest(
      "delete",
      `/user/cart/${id}`,
      {},
      appJson,
      rejectWithValue
    );
  }
);

// Deleting one item from the cart
export const deleteOneProduct = createAsyncThunk(
  "cart/deleteOneProduct",
  async ({ cartId, productId, itemId }, { rejectWithValue }) => {
    const token = null; // Guest-only store: the cart and wishlist live in this browser, never on a member account.
    if (!token) {
      try {
        const raw = localStorage.getItem("guest_cart");
        const arr = raw ? JSON.parse(raw) : [];
        const filtered = arr.filter((it) => {
          const pid = it.product?._id || it.product;
          return pid !== productId;
        });
  localStorage.setItem("guest_cart", JSON.stringify(filtered));
  try { window.dispatchEvent(new Event('guest_cart_updated')); } catch (e) {}
        return { productId };
      } catch (e) {
        return rejectWithValue("Failed to modify guest cart");
      }
    }

    return commonReduxRequest(
      "delete",
      `/user/cart/${cartId}/item/${productId}${lineQuery(itemId)}`,
      {},
      appJson,
      rejectWithValue
    );
  }
);

// Incrementing the count of one product
export const incrementCount = createAsyncThunk(
  "cart/incrementCount",
  async (
    { cartId, productId, itemId },
    { rejectWithValue }
  ) => {
    const token = null; // Guest-only store: the cart and wishlist live in this browser, never on a member account.
    if (!token) {
      try {
        const raw = localStorage.getItem("guest_cart");
        const arr = raw ? JSON.parse(raw) : [];
        const idx = arr.findIndex((it) => (it.product?._id || it.product) === productId);
        if (idx >= 0) {
          arr[idx].quantity = (arr[idx].quantity || 0) + 1;
          localStorage.setItem("guest_cart", JSON.stringify(arr));
          try { window.dispatchEvent(new Event('guest_cart_updated')); } catch (e) {}
          return { updatedItem: { product: productId } };
        }
        return rejectWithValue("Product not found in guest cart");
      } catch (e) {
        return rejectWithValue("Failed to update guest cart");
      }
    }

    return commonReduxRequest(
      "patch",
      `/user/cart-increment-quantity/${cartId}/item/${productId}${lineQuery(itemId)}`,
      {},
      appJson,
      rejectWithValue
    );
  }
);

// Decrementing the count of one product
export const decrementCount = createAsyncThunk(
  "cart/decrementCount",
  async ({ cartId, productId, itemId }, { rejectWithValue }) => {
    const token = null; // Guest-only store: the cart and wishlist live in this browser, never on a member account.
    if (!token) {
      try {
        const raw = localStorage.getItem("guest_cart");
        const arr = raw ? JSON.parse(raw) : [];
        const idx = arr.findIndex((it) => (it.product?._id || it.product) === productId);
        if (idx >= 0) {
          arr[idx].quantity = Math.max(0, (arr[idx].quantity || 0) - 1);
          // remove if quantity becomes zero
          const filtered = arr.filter((it) => (it.quantity || 0) > 0);
          localStorage.setItem("guest_cart", JSON.stringify(filtered));
          try { window.dispatchEvent(new Event('guest_cart_updated')); } catch (e) {}
          return { updatedItem: { product: productId } };
        }
        return rejectWithValue("Product not found in guest cart");
      } catch (e) {
        return rejectWithValue("Failed to update guest cart");
      }
    }

    return commonReduxRequest(
      "patch",
      `/user/cart-decrement-quantity/${cartId}/item/${productId}${lineQuery(itemId)}`,
      {},
      appJson,
      rejectWithValue
    );
  }
);

// Applying coupon to cart
export const applyCoupon = createAsyncThunk(
  "cart/applyCoupon",
  async (couponCode, { rejectWithValue }) => {
    return commonReduxRequest(
      "post",
      `/user/coupon-apply`,
      { code: couponCode },
      appJson,
      rejectWithValue
    );
  }
);

// Removing existing coupon of a cart

export const removeCoupon = createAsyncThunk(
  "cart/removeCoupon",
  async (couponCode, { rejectWithValue }) => {
    return commonReduxRequest(
      "post",
      "/user/coupon-remove",
      couponCode ? { code: couponCode } : {},
      appJson,
      rejectWithValue
    );
  }
);
