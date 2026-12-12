// Order status rules shared by the admin, return and customer flows.
// Pure functions only, so they can be unit tested without a database.

// Older admin screens wrote the British spelling straight into the database.
const STATUS_ALIASES = { cancelled: "canceled" };

const normalizeStatus = (status) =>
  typeof status === "string" ? STATUS_ALIASES[status.trim().toLowerCase()] || status.trim().toLowerCase() : status;

// Allowed moves from each status (keys and targets match the Order schema enum).
// "delivered" -> "return request" is only raised by the customer return flow,
// and the return statuses are only moved by the admin return screen.
const ORDER_TRANSITIONS = Object.freeze({
  pending: ["processing", "shipped", "canceled"],
  processing: ["shipped", "delivered", "canceled"],
  shipped: ["delivered"],
  delivered: ["return request"],
  "return request": ["return approved", "return rejected"],
  "return approved": ["pickup completed"],
  "return rejected": [],
  "pickup completed": ["returned"],
  returned: [],
  canceled: [],
});

// Statuses the general admin order screen may set. Return statuses go through
// the return screen, which has its own refund handling.
const ADMIN_ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "canceled", "returned"];
const RETURN_STATUSES = ["return request", "return approved", "return rejected", "pickup completed", "returned"];

function canTransition(from, to) {
  const current = normalizeStatus(from);
  const next = normalizeStatus(to);
  return Boolean(ORDER_TRANSITIONS[current]?.includes(next));
}

// The order screen may also record a returned order directly, without going
// through the customer return request steps.
const RETURNABLE_STATUSES = ["processing", "shipped", "delivered"];
const canMarkReturned = (from) => RETURNABLE_STATUSES.includes(normalizeStatus(from));

// Statuses an order may currently hold for a move into `to` to be allowed.
function sourcesFor(to) {
  const next = normalizeStatus(to);
  const sources = Object.keys(ORDER_TRANSITIONS).filter((from) => ORDER_TRANSITIONS[from].includes(next));
  // Orders saved with the legacy spelling behave like "canceled" (no moves out).
  return sources;
}

// Matches both spellings when filtering stored orders.
function statusFilterValues(status) {
  const value = normalizeStatus(status);
  return value === "canceled" ? ["canceled", "cancelled"] : [value];
}

// Customers may cancel before dispatch: not once a courier AWB is attached.
const CUSTOMER_CANCELLABLE = ["pending", "processing"];
function customerCanCancel(order) {
  return CUSTOMER_CANCELLABLE.includes(normalizeStatus(order?.status)) && !order?.shipment?.awb;
}

const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

module.exports = {
  ORDER_TRANSITIONS, ADMIN_ORDER_STATUSES, RETURN_STATUSES, CUSTOMER_CANCELLABLE,
  normalizeStatus, canTransition, canMarkReturned, sourcesFor, statusFilterValues, customerCanCancel, roundMoney,
};
