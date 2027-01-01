import { useEffect, useMemo, useRef, useState } from 'react';
import { categoryPath } from '@/lib/slug';
import { Link } from 'react-router-dom';
import richText from '@/lib/richText';
import { HOME_SLOTS, readHomePicks } from '@/lib/homeCategories';
import { ArrowRight, ChevronLeft, ChevronRight, Heart, ShoppingBag } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import toast from 'react-hot-toast';
import { URL } from '@/Common/api';
import { getImageUrl } from '@/Common/functions';
import { addToWishlist, deleteOneProductFromWishlist, getWishlist } from '@/redux/actions/user/wishlistActions';
import quoteIcon from '../../../assets/quote-icon.png';
import { normalizeProduct } from './shop-catalog';
import { trackAddToWishlist } from '@/lib/analytics';

// The homepage "Products" section: any four products, no category filter.
const homeProductsQuery = { limit: 4 };

export function useStorefrontFeed(path, key, params) {
  const [feed, setFeed] = useState(null);
  useEffect(() => {
    if (!params) return undefined; // No query yet: nothing to fetch.
    const controller = new AbortController();
    axios.get(`${URL}${path}`, { params, signal: controller.signal, timeout: 16000 })
      .then(({ data }) => {
        if (!Array.isArray(data[key])) throw new Error('Invalid storefront response');
        if (!controller.signal.aborted) setFeed({ params, status: 'ready', items: data[key] });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFeed({ params, status: 'error', items: [] });
      });
    return () => controller.abort();
  }, [path, key, params]);
  return feed && feed.params === params ? feed : { status: 'loading', items: [] };
}

// The hand-picked products; the automatic list when nothing is picked or none of the picks is on sale.
// `productIds` is undefined while the admin's choices are still loading.
function usePickedFeed(productIds, automatic) {
  const key = productIds?.join(',');
  const picked = useMemo(() => (key ? { ...automatic, ids: key } : null), [key, automatic]);
  const pickedFeed = useStorefrontFeed('/public/catalog', 'products', picked);
  const useAutomatic = key === '' || (picked && pickedFeed.status !== 'loading' && pickedFeed.items.length === 0);
  const automaticFeed = useStorefrontFeed('/public/catalog', 'products', useAutomatic ? automatic : null);
  return useAutomatic ? automaticFeed : pickedFeed;
}

const toProducts = items => items.map(product => normalizeProduct(product, image => getImageUrl(image, URL)));

export function HomeProducts({ buttonLabel, productIds }) {
  const dispatch = useDispatch();
  const user = useSelector(state => state.user.user);
  const { status, items } = usePickedFeed(productIds, homeProductsQuery);
  const products = toProducts(items);

  // Loads the wishlist once for the whole homepage; every product grid reads it from the store.
  useEffect(() => { dispatch(getWishlist()); }, [dispatch, user?._id]);

  return <>
    {status === 'loading' && <p role="status">Loading products…</p>}
    {status === 'error' && <p role="status">The catalog is temporarily unavailable.</p>}
    {status === 'ready' && products.length === 0 && <p>No products are available yet.</p>}
    <ProductGrid products={products} />
    {products.length > 0 && (
      <div className="ph-products-view-all">
        <Link to="/collections">{buttonLabel} <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
    )}
  </>;
}

// The admin's categories, fetched once and shared by every homepage category section.
let categoriesRequest = null;
export function loadCategories() {
  categoriesRequest ??= axios.get(`${URL}/public/catalog`, { params: { limit: 1 }, timeout: 6000 })
    .then(({ data }) => (Array.isArray(data.categories) ? data.categories : []))
    .catch(error => { categoriesRequest = null; throw error; });
  return categoriesRequest;
}

/**
 * The four homepage category positions, with the admin's choices applied. `category` is
 * undefined while loading and null when no category fits the position.
 */
export function useHomeCategories() {
  const [state, setState] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.all([
      loadCategories().catch(() => []),
      axios.get(`${URL}/public/setting/home_categories`, { timeout: 6000 }).then(({ data }) => data).catch(() => null),
    ]).then(([categories, saved]) => { if (active) setState({ categories, picks: readHomePicks(saved) }); });
    return () => { active = false; };
  }, []);

  const slots = HOME_SLOTS.map((slot, i) => {
    if (!state) return { ...slot, category: undefined, link: '/collections' };
    const pick = state.picks.slots[i];
    const standard = state.categories.find(item => slot.match.test(item.name));
    const chosen = state.categories.find(item => item._id === pick.categoryId);
    const category = chosen || standard || null;
    return {
      ...slot,
      category,
      // A different category than this position's usual one needs its own picture and wording.
      replaced: Boolean(chosen && chosen._id !== standard?._id),
      productIds: !pick.categoryId || chosen ? pick.productIds : [],
      link: category ? categoryPath(category) : '/collections',
    };
  });
  return { slots, featuredProductIds: state?.picks.featuredProductIds };
}

/**
 * One homepage section per shoe category. `match` finds the admin category by name, so the
 * section fills itself as products are added to that category in the admin panel.
 */
const fallbackProductQuery = { limit: 1 };
const PREVIEW_EMPTY_CATEGORIES = import.meta.env.DEV;

export function HomeCategorySection({ eyebrow, description, category, productIds, shopLabel, accent }) {
  const categoryId = category?._id;
  const automatic = useMemo(() => (categoryId ? { limit: 4, categoryId } : null), [categoryId]);
  const feed = usePickedFeed(categoryId ? productIds : [], automatic);
  const categoryProducts = categoryId ? toProducts(feed.items) : [];
  const resolving = category === undefined;
  const categoryEmpty = !resolving && (!categoryId || (feed.status !== 'loading' && categoryProducts.length === 0));
  // Development only: an empty category borrows one product from the catalogue so the layout can be previewed.
  // The live site never shows another category's product here; an empty section is hidden instead.
  const needsFallback = PREVIEW_EMPTY_CATEGORIES && categoryEmpty;
  const fallback = useStorefrontFeed('/public/catalog', 'products', needsFallback ? fallbackProductQuery : null);
  const products = needsFallback ? toProducts(fallback.items) : categoryProducts;
  const shopLink = category ? categoryPath(category) : '/collections';
  const loading = resolving || (categoryId && feed.status === 'loading') || (needsFallback && fallback.status === 'loading');
  if (!loading && products.length === 0 && !PREVIEW_EMPTY_CATEGORIES) return null;

  // The heading is the category's own name from the admin panel; `eyebrow` stands in until it loads.
  const heading = category?.name || eyebrow;
  // Always two lines, so every section lines up with the text and button beside it: "Executive / Safety Shoes".
  const words = heading.trim().split(/\s+/);
  const safetyAt = words.findIndex(word => /^safety$/i.test(word));
  const breakAt = safetyAt > 0 ? safetyAt : Math.ceil(words.length / 2);

  return <section className="ph-section ph-category-section" style={{ '--accent': accent }}>
    <div className="ph-heading"><div><h2>{words.slice(0, breakAt).join(' ')} <br />{words.slice(breakAt).join(' ')}</h2></div><div className="ph-category-heading-side"><p>{description}</p><Link className="ph-category-shop" to={shopLink}>{shopLabel} <ArrowRight size={16} /></Link></div></div>
    {loading && <p className="ph-category-status" role="status">Loading products…</p>}
    {!loading && products.length > 0 && <ProductGrid products={products} shopLink={shopLink} />}
    {!loading && products.length === 0 && <p className="ph-category-status">New products are coming soon.</p>}
  </section>;
}

// Colour of a photo's top-left corner, so the frame around an uncropped photo blends with its background.
// Some image hosts send no CORS headers, so a CORS request for them fails. Reload the picture without it;
// only the card-background colour sampling is lost.
export function retryWithoutCors(event) {
  const image = event.currentTarget;
  if (!image.hasAttribute('crossorigin')) return;
  image.removeAttribute('crossorigin');
  image.src = image.currentSrc || image.src;
}

export function cornerColor(image) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, 4, 4, 0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return a < 200 ? null : `rgb(${r}, ${g}, ${b})`; // Transparent corner: keep the default frame colour.
  } catch {
    return null; // The image host blocked reading pixels: keep the default frame colour.
  }
}

// With `shopLink`, a card opens that category in the shop instead of the single product page.
function ProductGrid({ products, shopLink }) {
  const [pending, setPending] = useState(null);
  const [backgrounds, setBackgrounds] = useState({});
  const matchPhotoBackground = (image, id) => {
    const color = cornerColor(image);
    if (color) setBackgrounds(current => (current[id] === color ? current : { ...current, [id]: color }));
  };
  const dispatch = useDispatch();
  const wishlist = useSelector(state => state.wishlist.wishlist);

  async function toggleWishlist(product, saved) {
    setPending(product.id);
    try {
      const action = saved
        ? deleteOneProductFromWishlist(product.id)
        : addToWishlist({ product: product.raw });
      await dispatch(action).unwrap();
      if (!saved) trackAddToWishlist(product.raw);
      await dispatch(getWishlist()).unwrap();
    } catch {
      toast.error('Could not update your wishlist. Please try again.');
    } finally {
      setPending(null);
    }
  }

  return <>
    <div className="ph-product-grid">
      {products.map(product => {
        const path = shopLink || `/product/${product.id}`;
        const saved = wishlist?.some(item => (item?.product?._id || item?.product) === product.id);
        const outOfStock = product.raw.status === 'out of stock';
        return (
          <article className="ph-product" key={product.id}>
            <div className="ph-product-image" style={backgrounds[product.id] ? { background: backgrounds[product.id] } : undefined}>
              <Link to={path} aria-label={`View ${product.name}`}><img src={product.image} alt={product.name} loading="lazy" crossOrigin="anonymous" onError={retryWithoutCors} onLoad={event => matchPhotoBackground(event.currentTarget, product.id)} /></Link>
              {outOfStock && <span className="ph-badge">Out of stock</span>}
              {!outOfStock && product.raw.offer > 0 && <span className="ph-badge">Special offer</span>}
              <div className="ph-product-icons">
                <button aria-label={`Wishlist: ${product.name}`} aria-pressed={Boolean(saved)} disabled={pending !== null} onClick={() => toggleWishlist(product, saved)}>
                  <Heart size={16} fill={saved ? '#9cff00' : 'none'} />
                </button>
                <Link to={path} aria-label={`Shop ${product.name}`}><ShoppingBag size={16} /></Link>
              </div>
            </div>
            <div className="ph-product-copy">
              <span className="ph-eyebrow">{product.eyebrow}</span>
              <h3><Link to={path}>{product.name}</Link></h3>
              {product.raw.description && <p>{product.raw.description}</p>}
              <div className="ph-product-bottom"><Link className="ph-product-button" to={path}>{shopLink ? 'Shop now' : 'View product'} →</Link></div>
            </div>
          </article>
        );
      })}
    </div>
  </>;
}

export function HomePromotions() {
  const { items } = useStorefrontFeed('/public/promotions', 'promotions');
  if (!items.length) return null;
  return (
    <section className="ph-strip" aria-label="Current flash sales">
      {items.slice(0, 3).map(promotion => (
        <Link to="/collections" key={promotion._id}>
          <strong>Flash sale · {promotion.code}</strong>
          <span>{promotion.description || `Use code ${promotion.code} at checkout`}</span>
        </Link>
      ))}
    </section>
  );
}

const testimonialImages = [1, 2, 3].map(n => `/images/home/testimonial-${n}.png`);

export function HomeReviews({ content }) {
  const featuredTestimonials = testimonialImages.map((image, index) => ({
    id: index,
    image,
    name: content[`review${index + 1}Name`],
    role: content[`review${index + 1}Role`],
    quote: content[`review${index + 1}Quote`],
  }));
  // The slider rotates the cards, so it moves even when every testimonial is already on screen.
  const [slide, setSlide] = useState({ start: 0, direction: 'next', turn: 0 });
  const reviewsRef = useRef(null);
  const count = featuredTestimonials.length;
  const ordered = featuredTestimonials.map((_, index) => featuredTestimonials[(slide.start + index) % count]);
  const goTo = (start, direction) => {
    setSlide(current => ({ start: (start + count) % count, direction, turn: current.turn + 1 }));
    reviewsRef.current?.scrollTo({ left: 0 });
  };

  return (
    <section className="ph-section ph-testimonials" id="testimonials" aria-labelledby="ph-testimonials-title">
      <span className="ph-eyebrow">{content.testimonialsEyebrow}</span>
      <h2 id="ph-testimonials-title">{richText(content.testimonialsTitle)}</h2>
      <p>{content.testimonialsText}</p>
      <div className="ph-review-row">
        <div ref={reviewsRef} className={`ph-reviews is-${slide.direction}`} tabIndex={0} role="group" aria-label="Featured testimonials" aria-live="polite">
          {ordered.map(review => (
            <article key={`${review.id}-${slide.turn}`}>
              <div className="ph-review-card-top">
                <span className="ph-review-rating" role="img" aria-label="5 out of 5 stars">
                  {[1, 2, 3, 4, 5].map(star => <span key={star} aria-hidden="true" />)}
                </span>
                <img className="ph-quote-icon" src={quoteIcon} width={26} height={18} alt="" />
              </div>
              <blockquote>"{review.quote}"</blockquote>
              <div className="ph-review-person">
                <img src={review.image} alt="" width={57} height={58} loading="lazy" />
                <div>
                  <strong>{review.name}</strong>
                  <span>{review.role}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
        {count > 1 && (
          <div className="ph-review-controls">
            <button type="button" aria-label="Previous testimonial" onClick={() => goTo(slide.start - 1, 'prev')}>
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <div className="ph-review-dots">
              {featuredTestimonials.map((review, index) => (
                <button
                  type="button"
                  key={review.id}
                  aria-label={`Show testimonial ${index + 1}`}
                  aria-current={index === slide.start}
                  onClick={() => goTo(index, index < slide.start ? 'prev' : 'next')}
                />
              ))}
            </div>
            <button type="button" aria-label="Next testimonial" onClick={() => goTo(slide.start + 1, 'next')}>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
