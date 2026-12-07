// Recommended upload sizes for every image the admin panel adds to the storefront.
// Each size is about twice the largest box the image fills on a 1920 px wide screen, so photos stay sharp on
// high-density displays. Keep this in step with the storefront CSS and docs/image-sizes.md.
export const imageSizeGuide = {
  product:
    "Recommended: 1600 × 1600 px, square (1:1), JPG or WebP. Keep the product centred with some space around it: product cards show the whole square, the product page trims a little from the top and bottom, and the small thumbnails trim more.",
  technical:
    "Recommended: 1280 × 520 px, wide (about 2.5:1), with a plain background. It fills a 637 × 260 px box in the technical specification card on desktop; the whole image is shown, never cropped.",
  homeBanner:
    "Recommended: 1600 × 699 px (about 2.3:1). Each image fills a 1398 × 611 px banner on a 1920 px screen and is shown whole, never cropped.",
  popupOffer:
    "Recommended: 820 × 920 px, portrait. It fills the left half of the offer popup (410 × 460 px on desktop) and is cropped to fit, so keep the subject centred.",
  category:
    "Category images are not shown on the storefront yet. If you add one, use a square image, 800 × 800 px.",
};
