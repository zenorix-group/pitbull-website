// The four collection cards of the homepage. A position with nothing chosen in the admin
// shows the category whose name matches `match`.
export const HOME_SLOTS = [
  { key: 'executive', fallbackName: 'Executive safety shoes', image: 'category-executive', match: /executive/i },
  { key: 'sport', fallbackName: 'Sport style safety shoes', image: 'category-sport', match: /sport/i },
  { key: 'esd', fallbackName: 'ESD safety shoes', image: 'category-esd', match: /\besd\b|electrical/i },
  { key: 'industrial', fallbackName: 'Industrial safety shoes', image: 'category-industrial', match: /industrial/i },
];
export const MAX_FEATURED = 16;

/** The saved setting in a fixed shape: the four card categories and the featured product picks. */
export function readHomePicks(saved) {
  const ids = Array.isArray(saved?.featuredProductIds)
    ? [...new Set(saved.featuredProductIds.filter(id => typeof id === 'string' && id))].slice(0, MAX_FEATURED) : [];
  return {
    slots: HOME_SLOTS.map((_, i) => ({ categoryId: saved?.slots?.[i]?.categoryId || '' })),
    featuredProductIds: ids,
  };
}
