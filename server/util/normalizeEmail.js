// Emails are stored and compared in lowercase without surrounding whitespace,
// so "Jane@Example.com " and "jane@example.com" are the same account.
const normalizeEmail = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

module.exports = { normalizeEmail };
