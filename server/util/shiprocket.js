const { CheckoutError, toMinor } = require("./storeMarkets");

const base = "https://apiv2.shiprocket.in/v1/external";
const quoteCache = new Map();
const trackingCache = new Map();
let token;
let signingIn;
let retryLoginAt = 0;

function credentials() {
  return { email: process.env.SHIPROCKET_API_EMAIL, password: process.env.SHIPROCKET_API_PASSWORD };
}

function shiprocketConfigured() {
  const { email, password } = credentials();
  return Boolean(email && password);
}

function quoteConfiguration() {
  const pickup = process.env.SHIPROCKET_PICKUP_PIN?.trim();
  const grams = Number(process.env.SHIPROCKET_DEFAULT_ITEM_GRAMS);
  const dimensions = ["LENGTH", "BREADTH", "HEIGHT"].map(name => process.env[`SHIPROCKET_BOX_${name}_CM`]?.trim());
  if (!shiprocketConfigured() || !/^[1-9]\d{5}$/.test(pickup || "") ||
    !Number.isSafeInteger(grams) || grams < 1 || grams > 100000 ||
    (dimensions.some(Boolean) && !dimensions.every(value => /^[1-9]\d{0,2}$/.test(value || "")))) {
    throw new CheckoutError("Shiprocket checkout requires API credentials, a pickup PIN and a default item weight. Supply all three box dimensions or leave them blank.", 503);
  }
  return { pickup, grams, dimensions };
}

function shiprocketQuoteConfigured() {
  try { quoteConfiguration(); return true; } catch { return false; }
}

async function request(path, options = {}) {
  try {
    return await fetch(base + path, {
      ...options, signal: AbortSignal.timeout(6500), redirect: "error",
    });
  } catch {
    throw new CheckoutError("The shipping provider is temporarily unavailable. Try again shortly.", 503);
  }
}

async function signIn() {
  if (!shiprocketConfigured()) throw new CheckoutError("The shipping provider is not configured.", 503);
  if (token) return token;
  if (Date.now() < retryLoginAt) throw new CheckoutError("The shipping provider is temporarily unavailable.", 503);
  signingIn ||= (async () => {
    const response = await request("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials()),
    });
    const result = response.ok ? await response.json().catch(() => null) : null;
    if (typeof result?.token !== "string" || !result.token) throw new CheckoutError("The shipping provider could not authenticate.", 503);
    token = result.token;
    return token;
  })().catch(error => {
    retryLoginAt = Date.now() + 30000;
    throw error;
  }).finally(() => { signingIn = null; });
  return signingIn;
}

async function get(path) {
  let bearer = await signIn();
  let response = await request(path, { headers: { Authorization: `Bearer ${bearer}` } });
  if (response.status === 401) {
    if (token === bearer) token = null;
    bearer = await signIn();
    response = await request(path, { headers: { Authorization: `Bearer ${bearer}` } });
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new CheckoutError("The shipping provider is temporarily unavailable. Try again shortly.", 503);
  const result = await response.json().catch(() => null);
  if (!result) throw new CheckoutError("The shipping provider returned an unreadable response.", 503);
  return result;
}

function cached(cache, key, ttl, load) {
  const existing = cache.get(key);
  if (existing?.expiresAt > Date.now()) return existing.value;
  cache.delete(key);
  if (cache.size >= 500) cache.delete(cache.keys().next().value);
  const entry = { expiresAt: Date.now() + ttl };
  entry.value = load().catch(error => {
    if (cache.get(key) === entry) cache.delete(key);
    throw error;
  });
  cache.set(key, entry);
  return entry.value;
}

async function quoteShiprocket(postalCode, lines) {
  const { pickup, grams, dimensions } = quoteConfiguration();
  const weight = lines.reduce((sum, line) => sum + (line.shippingWeightGrams || grams) * line.quantity, 0);
  const params = new URLSearchParams({
    pickup_postcode: pickup, delivery_postcode: postalCode, cod: "0", weight: (weight / 1000).toFixed(3),
  });
  if (dimensions.every(Boolean)) {
    ["length", "breadth", "height"].forEach((name, index) => params.set(name, dimensions[index]));
  }
  return cached(quoteCache, params.toString(), 90000, async () => {
    const response = await get(`/courier/serviceability/?${params}`);
    const providers = response?.data?.available_courier_companies;
    if (response && !Array.isArray(providers)) throw new CheckoutError("The shipping provider did not return a delivery quote.", 503);
    const offers = (providers || []).flatMap(provider => {
      const rawRate = provider.rate;
      const rate = Number(rawRate);
      const id = Number(provider.courier_company_id);
      const carrier = typeof provider.courier_name === "string" ? provider.courier_name.trim().slice(0, 120) : "";
      const days = Number(provider.estimated_delivery_days);
      if (rawRate == null || rawRate === "" || !Number.isFinite(rate) || rate < 0 || rate > 1000000 ||
        !Number.isSafeInteger(id) || id < 1 || !carrier || Number(provider.blocked) === 1) return [];
      return [{ provider: "shiprocket", carrier, courierId: id, amount: toMinor(rate), estimatedDays: Number.isInteger(days) && days > 0 && days <= 365 ? days : undefined }];
    });
    offers.sort((left, right) => left.amount - right.amount || (left.estimatedDays ?? Infinity) - (right.estimatedDays ?? Infinity) || left.courierId - right.courierId);
    if (providers?.length && !offers.length && providers.some(provider => Number(provider.blocked) !== 1)) {
      throw new CheckoutError("The shipping provider did not return a valid delivery rate.", 503);
    }
    // A null here represents a confirmed unserviceable PIN, not a provider failure.
    return offers[0] || null;
  });
}

function normalizeAwb(value) {
  const awb = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!/^[A-Z0-9-]{4,35}$/.test(awb)) throw new CheckoutError("Enter a valid Shiprocket AWB number.");
  return awb;
}

async function trackShiprocket(value) {
  const awb = normalizeAwb(value);
  return cached(trackingCache, awb, 120000, async () => {
    const response = await get(`/courier/track/awb/${encodeURIComponent(awb)}`);
    const tracking = response?.tracking_data;
    const shipments = Array.isArray(tracking?.shipment_track) ? tracking.shipment_track : [];
    const shipment = shipments.find(entry => String(entry.awb_code || "").toUpperCase() === awb);
    if (!shipment) return null;
    const clean = value => typeof value === "string" ? value.trim().slice(0, 140) : undefined;
    return {
      awb, status: clean(shipment.current_status) || "Tracking available",
      carrier: clean(shipment.courier_name),
      deliveryEstimate: clean(tracking.etd) || clean(shipment.edd),
    };
  });
}

module.exports = { shiprocketConfigured, shiprocketQuoteConfigured, quoteShiprocket, normalizeAwb, trackShiprocket };
