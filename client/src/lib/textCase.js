// Admin text is often typed in capitals. The design sets names in normal case ("Executive Safety Shoes")
// and uses capitals only where its styles say so, so all-capital text is shown in normal case.
const ACRONYMS = new Set(['ESD', 'PPE', 'PVC', 'PU', 'TPU', 'UAE', 'EU', 'B2B', 'PITBULL', 'HRO', 'SRC', 'CI', 'HI', 'WRU', 'S1', 'S1P', 'S2', 'S3', 'S4', 'S5', 'O1', 'O2']);
const isAllCaps = text => /[A-Z]/.test(text) && text === text.toUpperCase();

export function titleCase(text) {
  const value = String(text ?? '');
  if (!isAllCaps(value)) return value;
  return value.toLowerCase().replace(/[a-z0-9]+/g, word => (ACRONYMS.has(word.toUpperCase()) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1)));
}

export function sentenceCase(text) {
  const value = String(text ?? '');
  if (!isAllCaps(value)) return value;
  return value.toLowerCase().replace(/(^\s*|[.!?]\s+)([a-z])/g, (_, lead, letter) => lead + letter.toUpperCase())
    .replace(/[a-z0-9]+/g, word => (ACRONYMS.has(word.toUpperCase()) ? word.toUpperCase() : word));
}
