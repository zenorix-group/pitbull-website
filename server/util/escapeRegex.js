// Escapes user input so it is matched literally inside a RegExp / $regex
// query. Without this, a search like "(a+)+$" could be used to make MongoDB
// spend a long time evaluating a pathological pattern, or to match more
// records than the search text intends.
const escapeRegex = (value, maxLength = 100) =>
  String(value ?? "")
    .trim()
    .slice(0, maxLength)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = { escapeRegex };
