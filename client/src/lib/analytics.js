// GA4-style ecommerce events pushed to the GTM dataLayer.
const CURRENCY = "INR";

const toNumber = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

// Builds a GA4 item from a product object (and optional quantity).
export const toItem = (product, quantity = 1) => ({
  item_id: String(product?._id || product?.id || ""),
  item_name: product?.name || "",
  price: toNumber(product?.price),
  quantity: toNumber(quantity) || 1,
});

// Builds items from cart rows shaped like { product, quantity }.
export const cartToItems = (rows = []) =>
  rows
    .filter((row) => row && row.product)
    .map((row) => toItem(row.product, row.quantity));

export const itemsValue = (items = []) =>
  items.reduce((sum, i) => sum + i.price * i.quantity, 0);

export const pushEcommerce = (event, { value, items, ...extra }) => {
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ ecommerce: null }); // clear the previous ecommerce object
    window.dataLayer.push({
      event,
      ecommerce: {
        currency: CURRENCY,
        value: toNumber(value),
        items,
        ...extra,
      },
    });
  } catch (e) {
    // Tracking must never break the page.
  }
};

export const trackViewItem = (product, quantity = 1) =>
  pushEcommerce("view_item", {
    value: toNumber(product?.price) * (toNumber(quantity) || 1),
    items: [toItem(product, quantity)],
  });

export const trackAddToCart = (product, quantity = 1) => {
  const items = [toItem(product, quantity)];
  pushEcommerce("add_to_cart", { value: itemsValue(items), items });
};

export const trackBeginCheckout = (items, value) =>
  pushEcommerce("begin_checkout", { value: value ?? itemsValue(items), items });

// Fires once per transaction_id, even if the page is refreshed.
export const trackPurchase = ({ transactionId, value, items, shipping, coupon }) => {
  const id = String(transactionId || "");
  if (!id) return;
  try {
    const key = `purchase_tracked_${id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch (e) {
    // sessionStorage unavailable: fire anyway.
  }
  pushEcommerce("purchase", {
    transaction_id: id,
    value,
    items,
    ...(shipping !== undefined ? { shipping: toNumber(shipping) } : {}),
    ...(coupon ? { coupon } : {}),
  });
};
