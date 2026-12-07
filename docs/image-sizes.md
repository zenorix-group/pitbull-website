# Image sizes for admin uploads

Every image an admin can upload, where it appears on the storefront, and the size to upload.

Box sizes were measured on a 1920 px wide screen. Recommended sizes are about twice the box so photos stay
sharp on high-density (retina) screens. The same text is shown under each upload field in the admin panel;
it lives in `client/src/lib/imageSizeGuide.js`, so change both together.

| # | Admin field (where to upload) | Where it shows on the storefront | Box on a 1920 px screen | Fit | Upload this |
|---|---|---|---|---|---|
| 1 | **Products → Add / Edit → Product Images / Product Thumbnail** (first image = cover) | Home page product cards (All products and each category section) | 340 × 366 px | Whole image shown | **1600 × 1600 px, square** |
| 1 | same image | Shop page (`/collections`) product cards | 344 × 344 px | Cropped to square | same |
| 1 | same image | Product page main gallery | 847 × 802 px | Cropped slightly top and bottom | same |
| 1 | same image | Product page thumbnails under the gallery | 198 × 124 px | Cropped top and bottom | same |
| 1 | cover image only | Product page overview section photo | 611 × 358 px | Cropped top and bottom | same |
| 2 | **Products → Edit → Additional images** (more images) | Product page gallery and thumbnails (as above) | 847 × 802 / 198 × 124 px | Cropped slightly | **1600 × 1600 px, square** |
| 3 | **Products → Technical overview image** | Product page technical specification card | 637 × 260 px | Whole image shown | **1280 × 520 px, wide (~2.5:1)** |
| 4 | **Home Banner Management → Banner 1 / 2 / 3** | Home page full-width promo banners (after Shop by Category; after the Safety Footwear ranges; before customer reviews) | 1398 × 611 px | Whole image shown | **1600 × 699 px (~2.3:1)** |
| 5 | **Popup Settings → Promotional Offers → Banner Image** | Left half of the offer popup | 410 × 460 px (desktop) | Cropped to fit | **820 × 920 px, portrait** |
| 6 | **Categories → Category image** | Not shown on the storefront yet | none | none | 800 × 800 px, square (if used later) |

## Tips

- Keep the product centred with some empty space around it. Square photos lose a little at the top and
  bottom on the product page, and more in the small thumbnails.
- Use a plain background. The product page fills the space around a photo with the colour of its top-left corner.
- Use JPG or WebP for photos and keep each file under about 500 KB. Category images must be under 5 MB.
- On phones the boxes are narrower, but the shape is the same, so the sizes above work everywhere.

## Fixed artwork (not uploaded from the admin panel)

These ship with the site code, in `client/public/images/home`, so the admin panel cannot change them:
the home hero video, the four "Shop by category" cards, the green / red / bulk banners (1512 × 584 artwork)
and the testimonial photos.
