import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import toast from 'react-hot-toast';
import { URL } from '@/Common/api';
import { getImageUrl } from '@/Common/functions';
import { addToWishlist, deleteOneProductFromWishlist, getWishlist } from '@/redux/actions/user/wishlistActions';
import quoteIcon from '../../../assets/quote-icon.png';
import { normalizeProduct } from './shop-catalog';
import { trackAddToWishlist } from '@/lib/analytics';

const catalogTabs = [
  ['', 'All'],
  ['safety-shoes', 'Safety shoes'],
  ['work-shoes', 'Work wear'],
  ['ppe', 'PPE'],
  ['esd', 'ESD'],
  ['accessories', 'Accessories'],
];

function useStorefrontFeed(path, key, params) {
  const [feed, setFeed] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${URL}${path}`, { params, signal: controller.signal, timeout: 6000 })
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

export function HomeProducts() {
  const [category, setCategory] = useState('');
  const [pending, setPending] = useState(null);
  const dispatch = useDispatch();
  const user = useSelector(state => state.user.user);
  const wishlist = useSelector(state => state.wishlist.wishlist);
  const catalogQuery = useMemo(() => ({ limit: 6, ...(category && { category }) }), [category]);
  const { status, items } = useStorefrontFeed('/public/catalog', 'products', catalogQuery);
  const products = items.map(product => normalizeProduct(product, image => getImageUrl(image, URL)));

  useEffect(() => { dispatch(getWishlist()); }, [dispatch, user?._id]);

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
    <div className="ph-filters">
      {catalogTabs.map(([value, label]) => (
        <button key={value} className={category === value ? 'active' : ''} aria-pressed={category === value} onClick={() => setCategory(value)}>
          {label}
        </button>
      ))}
      <Link to={category ? `/collections?category=${category}` : '/collections'}>View all →</Link>
    </div>
    {status === 'loading' && <p role="status">Loading products…</p>}
    {status === 'error' && <p role="status">The catalog is temporarily unavailable.</p>}
    {status === 'ready' && products.length === 0 && <p>No products are available yet.</p>}
    <div className="ph-product-grid">
      {products.map(product => {
        const path = `/product/${product.id}`;
        const saved = wishlist?.some(item => (item?.product?._id || item?.product) === product.id);
        const outOfStock = product.raw.status === 'out of stock';
        return (
          <article className="ph-product" key={product.id}>
            <div className="ph-product-image">
              <Link to={path} aria-label={`View ${product.name}`}><img src={product.image} alt={product.name} loading="lazy" /></Link>
              {outOfStock && <span className="ph-badge">Out of stock</span>}
              {!outOfStock && product.raw.offer && <span className="ph-badge">Special offer</span>}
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
              <div className="ph-product-bottom"><Link to={path}>View product →</Link></div>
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

const featuredTestimonials = [
  {
    name: 'User 1',
    role: 'Site Supervisor (Construction)',
    image: '/images/home/testimonial-1.png',
    quote: "These boots have seen more rebar and concrete than I can count. The comfort right out of the box is incredible, and they hold up to the absolute worst conditions on site. They don't just protect my feet; they keep me standing strong for 12 hours straight.",
  },
  {
    name: 'User 2',
    role: 'Warehouse Operations (Logistics)',
    image: '/images/home/testimonial-2.png',
    quote: "In logistics, you are constantly moving. The toe protection is exactly what I need around heavy pallets, but it's the stability and ankle support that really set these apart. Best safety shoes I've owned in a decade.",
  },
  {
    name: 'User 3',
    role: 'Maintenance Technician (Industrial)',
    image: '/images/home/testimonial-3.png',
    quote: 'Slick floors, oil spills, and heavy machinery are my daily reality. The traction on the PITBULLs is unmatched. I feel completely secure and grounded no matter where I\'m working in the plant. True heavy-duty performance.',
  },
];

export function HomeReviews() {
  return (
    <section className="ph-section ph-testimonials" id="testimonials" aria-labelledby="ph-testimonials-title">
      <span className="ph-eyebrow">Field tested</span>
      <h2 id="ph-testimonials-title">Built for the job. Trusted<br /><em>in the field</em>.</h2>
      <p>Real workers. Real environments. Real protection.</p>
      <div className="ph-review-row">
        <div className="ph-reviews" tabIndex={0} role="group" aria-label="Featured testimonials">
          {featuredTestimonials.map(review => (
            <article key={review.name}>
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
      </div>
    </section>
  );
}
