const env = import.meta.env || {};
const gaId = /^G-[A-Z0-9]{4,20}$/.test(env.VITE_GA4_MEASUREMENT_ID || "") ? env.VITE_GA4_MEASUREMENT_ID : "";
const pixelId = /^\d{8,22}$/.test(env.VITE_META_PIXEL_ID || "") ? env.VITE_META_PIXEL_ID : "";
const CURRENCY = "AED";
const consentKey = "pitbull_analytics_choice";
const purchaseKey = "pitbull_analytics_purchases";
const purchases = new Set();
const trackablePages = new Set(["/", "/collections", "/cart", "/checkout", "/order-confirmation", "/about-us", "/contact-us"]);
const metaEvents = {
  page_view: "PageView",
  view_item: "ViewContent",
  add_to_cart: "AddToCart",
  add_to_wishlist: "AddToWishlist",
  begin_checkout: "InitiateCheckout",
  purchase: "Purchase",
};
let allowed = false;
let googleLoaded = false;
let metaLoaded = false;
let lastPage = "";

export const analyticsAvailable = Boolean(gaId || pixelId);
export const analyticsSettingsEvent = "pitbull:analytics-settings";

export function readAnalyticsChoice() {
  try {
    const choice = localStorage.getItem(consentKey);
    return ["allow", "decline"].includes(choice) ? choice : null;
  } catch {
    return null;
  }
}

export function saveAnalyticsChoice(choice) {
  try { localStorage.setItem(consentKey, choice); } catch { /* Keep the choice for this page. */ }
}

function pagePath(location) {
  const path = location.pathname.replace(/\/+$/, "") || "/";
  const search = new URLSearchParams(location.search);
  const product = /^\/product\/[a-z0-9-]+$/i.test(path) && !/^\/product\/(pb3-performance-s3|preview(-\d+)?)$/i.test(path);
  if (search.has("preview") || (!trackablePages.has(path) && !product && !/^\/collections\/[a-z0-9-]+$/.test(path))) return null;
  if (search.has("search") || search.has("coupon")) return null;
  return path;
}

export const isAnalyticsPage = location => Boolean(pagePath(location));

function metaAllowed(location) {
  if (location.hash) return false;
  // Meta may attach the browser URL to its event. Only permit known, non-sensitive query values.
  return [...new URLSearchParams(location.search)].every(([name, value]) =>
    (name === "page" && /^\d{1,5}$/.test(value)) ||
    (name === "category" && ["safety-shoes", "work-shoes", "work-wear", "ppe", "esd", "accessories"].includes(value))
  );
}

function addScript(src) {
  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "origin";
  script.src = src;
  document.head.append(script);
}

function startGoogle() {
  if (!gaId) return;
  window[`ga-disable-${gaId}`] = false;
  if (googleLoaded) return;
  window.dataLayer ||= [];
  window.gtag ||= function () { window.dataLayer.push(arguments); };
  window.gtag("consent", "default", {
    analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
  });
  window.gtag("js", new Date());
  window.gtag("config", gaId, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`);
  googleLoaded = true;
}

function startMeta() {
  if (!pixelId || !metaAllowed(window.location)) return;
  if (metaLoaded) {
    window.fbq("consent", "grant");
    return;
  }
  if (!window.fbq) {
    const fbq = function () {
      if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
      else fbq.queue.push(arguments);
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    window.fbq = fbq;
    window._fbq ||= fbq;
    addScript("https://connect.facebook.net/en_US/fbevents.js");
  }
  window.fbq("set", "autoConfig", false, pixelId);
  window.fbq("init", pixelId);
  window.fbq("consent", "grant");
  metaLoaded = true;
}

export function updateAnalytics(choice, storefront) {
  const path = storefront && pagePath(window.location);
  allowed = Boolean(analyticsAvailable && choice === "allow" && path);
  if (!allowed) {
    lastPage = "";
    if (gaId) window[`ga-disable-${gaId}`] = true;
    if (metaLoaded) try { window.fbq("consent", "revoke"); } catch { /* Analytics is optional. */ }
    return;
  }
  try { startGoogle(); } catch { /* Analytics is optional. */ }
  try { startMeta(); } catch { /* Analytics is optional. */ }
  if (metaLoaded && !metaAllowed(window.location)) {
    try { window.fbq("consent", "revoke"); } catch { /* Analytics is optional. */ }
  }
  if (path === lastPage) return;
  lastPage = path;
  sendEvent("page_view", {});
}

function sendEvent(event, params, { pixelValue, eventId } = {}) {
  if (!allowed) return false;
  const path = pagePath(window.location);
  if (!path) return false;
  let sent = false;
  if (googleLoaded) try {
    window.gtag("event", event, {
      ...params, send_to: gaId, page_location: `${window.location.origin}${path}`, page_referrer: "",
    });
    sent = true;
  } catch { /* Analytics is optional. */ }
  if (metaLoaded && metaEvents[event] && metaAllowed(window.location)) {
    const items = params.items || [];
    const metaParams = event === "page_view" ? {} : {
      content_type: "product", content_ids: items.map(item => item.item_id),
      contents: items.map(item => ({ id: item.item_id, quantity: item.quantity, item_price: item.price })),
      currency: params.currency, value: pixelValue ?? params.value,
    };
    try {
      window.fbq("trackSingle", pixelId, metaEvents[event], metaParams, ...(eventId ? [{ eventID: eventId }] : []));
      sent = true;
    } catch { /* Analytics is optional. */ }
  }
  return sent;
}

const number = value => {
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : 0;
};

export const toItem = (product, quantity = 1) => ({
  item_id: String(product?._id || product?.id || ""),
  item_name: product?.name || "",
  price: number(product?.price),
  quantity: number(quantity) || 1,
});

export const cartToItems = (rows = [], includedTaxRate = 0) =>
  rows.filter(row => row?.product).map(row => {
    const item = toItem(row.product, row.quantity);
    const taxFactor = 1 + number(includedTaxRate) / 100;
    const discount = number(row.discount) / item.quantity / taxFactor;
    const price = Math.max(0, item.price / taxFactor - discount);
    return { ...item, price, ...(discount && { discount }) };
  });

export const itemsValue = (items = []) => items.reduce((sum, item) => sum + item.price * item.quantity, 0);

export function pushEcommerce(event, { items = [], value, currency = CURRENCY, ...rest }, options) {
  const products = items.filter(item => item.item_id);
  if (!products.length) return false;
  return sendEvent(event, { ...rest, value: number(value ?? itemsValue(products)), currency, items: products }, options);
}

export const trackViewItem = product => pushEcommerce("view_item", {
  items: [toItem(product)], currency: product?.currency || CURRENCY,
});
export const trackAddToCart = (product, quantity = 1) => pushEcommerce("add_to_cart", {
  items: [toItem(product, quantity)], currency: product?.currency || CURRENCY,
});
export const trackAddToWishlist = product => pushEcommerce("add_to_wishlist", {
  items: [toItem(product)], currency: product?.currency || CURRENCY,
});
export const trackBeginCheckout = (items, value, currency = CURRENCY) =>
  pushEcommerce("begin_checkout", { items, value, currency });

export function trackPurchase({ transactionId, value, orderTotal, items, shipping, tax, currency = CURRENCY }) {
  const id = String(transactionId || "");
  if (!id || purchases.has(id)) return;
  let seen = [];
  try {
    const saved = JSON.parse(localStorage.getItem(purchaseKey) || "[]");
    if (Array.isArray(saved)) seen = saved;
    if (seen.includes(id)) return;
  } catch { /* The in-page set still prevents repeats. */ }
  if (!pushEcommerce("purchase", {
    transaction_id: id, value, items, currency,
    ...(tax !== undefined && { tax: number(tax) }),
    ...(shipping !== undefined && { shipping: number(shipping) }),
  }, { pixelValue: orderTotal, eventId: `pitbull-purchase-${id}` })) return;
  purchases.add(id);
  try { localStorage.setItem(purchaseKey, JSON.stringify([...seen, id].slice(-80))); } catch { /* Tracking never blocks checkout. */ }
}

export function trackConfirmedOrder(order, quote) {
  const items = cartToItems(quote.items, quote.taxIncluded ? quote.taxRate : 0);
  trackPurchase({
    transactionId: order.orderId || order._id,
    value: Math.round(itemsValue(items) * 100) / 100,
    orderTotal: order.totalPrice, currency: order.currency, items, shipping: order.shipping, tax: order.tax,
  });
}
