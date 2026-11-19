import { createAsyncThunk } from "@reduxjs/toolkit";
import { commonReduxRequest } from "@common/api";
import { appJson } from "@common/configurations";
import { transferGuestShopping } from "@/lib/transferGuestShopping";

const lineQuery = (itemId) => itemId ? `?itemId=${encodeURIComponent(itemId)}` : "";

// Fetching whole cart
export const getCart = createAsyncThunk(
  "cart/getCart",
  async (_arg, { rejectWithValue, getState }) => {
    const token = localStorage.getItem("token");
    if (!token) {
      try {
        const raw = localStorage.getItem("guest_cart");
        const items = raw ? JSON.parse(raw) : [];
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
    const token = localStorage.getItem("token");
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
    const token = localStorage.getItem("token");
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
    const token = localStorage.getItem("token");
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
    const token = localStorage.getItem("token");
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
    const url = couponCode ? `/user/coupon-remove?code=${couponCode}` : `/user/coupon-remove`;
    return commonReduxRequest(
      "get",
      url,
      {},
      appJson,
      rejectWithValue
    );
  }
);
