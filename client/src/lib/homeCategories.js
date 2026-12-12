// The four category positions on the homepage. A position with nothing chosen in the admin
// shows the category whose name matches `match`.
export const HOME_SLOTS = [
  { key: 'executive', fallbackName: 'Executive safety shoes', image: 'category-executive', match: /executive/i },
  { key: 'sport', fallbackName: 'Sport style safety shoes', image: 'category-sport', match: /sport/i },
  { key: 'esd', fallbackName: 'ESD safety shoes', image: 'category-esd', match: /\besd\b|electrical/i },
  { key: 'industrial', fallbackName: 'Industrial safety shoes', image: 'category-industrial', match: /industrial/i },
];
export const PRODUCTS_PER_SECTION = 4;

/** The saved setting in a fixed shape: four positions plus the "full range" picks. */
export function readHomePicks(saved) {
  const ids = list => (Array.isArray(list) ? list.filter(id => typeof id === 'string' && id).slice(0, PRODUCTS_PER_SECTION) : []);
  return {
    slots: HOME_SLOTS.map((_, i) => ({ categoryId: saved?.slots?.[i]?.categoryId || '', productIds: ids(saved?.slots?.[i]?.productIds) })),
    rangeProductIds: ids(saved?.rangeProductIds),
  };
}
