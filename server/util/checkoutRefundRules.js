// Pure rules for refunding captured checkouts. Kept separate for unit tests.

const QUOTE_TTL_MS = 30 * 60 * 1000;

// True when the customer started paying more than 30 minutes after the quote
// was saved. Uses the payment's own creation time (Razorpay `created_at`, in
// seconds), so a payment made in time but reported late by a webhook still counts.
function paidAfterQuoteExpired(quoteCreatedAt, paymentCreatedAtSeconds, ttlMs = QUOTE_TTL_MS) {
  const quoted = quoteCreatedAt ? new Date(quoteCreatedAt).getTime() : NaN;
  const paid = Number(paymentCreatedAtSeconds) * 1000;
  if (!Number.isFinite(quoted) || !Number.isFinite(paid) || paid <= 0) return false;
  return paid - quoted > ttlMs;
}

// Minor units still refundable on a provider payment entity.
function refundableAmount(payment) {
  const amount = Number(payment?.amount);
  const refunded = Number(payment?.amount_refunded || 0);
  if (!Number.isSafeInteger(amount) || amount <= 0 || payment?.status === "refunded") return 0;
  return Math.max(0, amount - (Number.isFinite(refunded) ? refunded : 0));
}

module.exports = { QUOTE_TTL_MS, paidAfterQuoteExpired, refundableAmount };
