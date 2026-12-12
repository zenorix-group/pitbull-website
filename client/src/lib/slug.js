// Readable address segments. Keep slugify the same as server/util/slug.js.
export const slugify = value => String(value || '')
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const acronyms = new Set(['esd', 'ppe', 's3', 's1p']);
export const titleFromSlug = slug => slug.split('-').filter(Boolean)
  .map(word => acronyms.has(word) ? word.toUpperCase() : word === 'and' ? '&' : word[0].toUpperCase() + word.slice(1))
  .join(' ');

export const categoryPath = category => `/collections/${slugify(category.name)}`;

// Addresses that were only rewritten to their readable form, so analytics does not count them twice.
export const rewrittenPaths = new Set();
