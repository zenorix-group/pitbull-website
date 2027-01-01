import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Was from '@/components/pbd/Was';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import useBanner from '@/hooks/useBanner';
import { URL } from '@/Common/api';
import { getImageUrl } from '@/Common/functions';
import { addToWishlist, deleteOneProductFromWishlist, getWishlist } from '@/redux/actions/user/wishlistActions';
import { trackAddToWishlist } from '@/lib/analytics';
import { money } from '../components/checkout-reference';
import PbdHeader from '@/components/pbd/PbdHeader';
import PbdFooter, { PbdFloating } from '@/components/pbd/PbdFooter';
import Icon from '@/components/pbd/PbdIcon';
import { sentenceCase, titleCase } from '@/lib/textCase';
import usePbdCategories from '@/components/pbd/usePbdCategories';
import { cornerColor, retryWithoutCors, useHomeCategories, useStorefrontFeed } from './HomeStorefront';
import './home-v2.css';
import './home-v2-extra.css';

const A = '/images/home-v2/';

// Design copy and artwork for the four collections, in the order of the homepage positions.
const COLLECTIONS = [
  { key: 'executive', name: 'Executive Safety Shoes', text: 'Professional styling for office, supervisory and client-facing roles.', art: 'executive.webp', alt: 'Black executive safety shoe with a professional leather-style finish',
    finder: 'Professional / office', finderText: 'For roles that combine professional presentation and workplace protection.', finderArt: 'finder-executive.webp' },
  { key: 'sport', name: 'Sports Style Safety Shoes', text: 'Sport-inspired styling for professionals on the move.', art: 'sports.webp', alt: 'Black and lime sports style safety footwear',
    finder: 'Active / on the move', finderText: 'Explore sport-inspired designs for mobile working roles.', finderArt: 'finder-sports.webp' },
  { key: 'esd', name: 'ESD Safety Shoes', text: 'Specialist footwear for environments requiring electrostatic discharge control.', art: 'esd.webp', alt: 'Tan and black ESD safety footwear',
    finder: 'Static-sensitive environments', finderText: 'Explore models intended for electrostatic-sensitive workplaces; verify each model’s ESD properties.', finderArt: 'finder-esd.webp' },
  { key: 'industrial', name: 'Industrial Safety Shoes', text: 'Work-focused footwear for manufacturing, construction and industrial applications.', art: 'industrial.webp', alt: 'Black industrial safety shoe with red accents',
    finder: 'Industrial / site work', finderText: 'Explore footwear for industrial roles; match specifications to your workplace hazards.', finderArt: 'finder-industrial.webp' },
];

const TECH = [
  ['impact', 'Toe protection', 'Explore toe-cap materials and model-specific impact protection.'],
  ['traction', 'Slip resistance', 'Compare outsole grip specifications for different working surfaces.'],
  ['penetration', 'Penetration resistance', 'Check model-specific resistance to penetration from sharp objects underfoot.'],
  ['esd', 'ESD control', 'Check verified electrostatic discharge control properties. ESD footwear is not electrical insulation.'],
];

const FAQS = [
  ['How do I choose the right safety shoes?', 'Consider your workplace risk assessment, required safety classification, materials and fit. Refer to the verified specifications of the individual model before choosing.'],
  ['What is the difference between S1P and S3 safety shoes?', 'These classifications describe different combinations of protective properties. S3 includes upper water penetration and absorption requirements and a cleated outsole. Check the standard edition and model-specific specifications.'],
  ['What are ESD safety shoes?', 'ESD footwear helps control electrostatic discharge in suitable working environments. It is not a substitute for electrically insulating footwear.'],
  ['How do I choose my correct shoe size?', 'Refer to the model’s EU size guide and fit information before ordering. Contact our team if you need assistance.'],
  ['Can businesses place bulk orders?', 'Contact PITBULL to discuss footwear selection, quantities and delivery requirements for corporate or distributor orders.'],
  ['How can I track my order?', 'Use the Track Order section to check the progress of your purchase. Contact our team if you need further assistance.'],
];

const scrollTo = id => event => {
  const target = document.getElementById(id);
  if (!target) return;
  event.preventDefault();
  target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
};

// A category name on two lines: "Executive / Safety Shoes".
function twoLines(name) {
  const words = name.trim().split(/\s+/);
  const safetyAt = words.findIndex(word => /^safety$/i.test(word));
  const at = safetyAt > 0 ? safetyAt : Math.ceil(words.length / 2);
  return [words.slice(0, at).join(' '), words.slice(at).join(' ')];
}

function Hero() {
  const [ready, setReady] = useState(false);
  const [reduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return <section className="hero video-hero" aria-labelledby="hero-title">
    <div className="hero-media" aria-hidden="true">
      {!reduced && <video className={ready ? 'is-ready' : undefined} src="/videos/pitbull-hero.mp4" poster={`${A}hero-video-poster.webp`} autoPlay muted loop playsInline disablePictureInPicture preload="metadata" aria-hidden="true" onPlaying={() => setReady(true)} onError={() => setReady(false)} />}
    </div>
    <div className="hero-shade" />
    <div className="wrap hero-grid">
      <div className="hero-copy">
        <h1 id="hero-title" aria-label="Engineered for better safety">Engineered <span className="accent">for better</span> <span className="line2">safety</span></h1>
        <p>Professional safety footwear designed for protection, comfort and performance across demanding workplaces.</p>
        <div className="actions">
          <Link className="btn primary" to="/collections">Explore Safety Shoes <Icon name="arrow" action /></Link>
          <Link className="btn ghost" to="/corporate-bulk">Request Bulk Quote<Icon name="arrow" action /></Link>
        </div>
        <div className="hero-stats" aria-label="PITBULL footwear and business highlights">
          {[['04', 'SHOE RANGES'], ['ESD', 'SPECIALIST RANGE'], ['B2B', 'BULK ORDERS']].map(([value, label]) => <div className="hero-stat" key={label}><strong>{value}</strong><span>{label}</span></div>)}
        </div>
      </div>
    </div>
  </section>;
}

function Benefits() {
  const items = [
    ['footwear', 'Find your footwear', 'Explore by working environment', '#footwear-finder'],
    ['ruler', 'Find the right fit', 'Product and sizing guidance', '/faqs'],
    ['package-track', 'Order support', 'Track your purchase', '/track-order'],
  ];
  return <div className="hero-bottom"><div className="wrap benefits">
    {items.map(([icon, title, text, to]) => {
      const inner = <><Icon name={icon} /><div><b>{title}</b><small>{text}</small></div><span className="utility-arrow" aria-hidden="true"><Icon name="arrow" action /></span></>;
      return to.startsWith('#') ? <a className="benefit" key={title} href={to} onClick={scrollTo(to.slice(1))}>{inner}</a> : <Link className="benefit" key={title} to={to}>{inner}</Link>;
    })}
  </div></div>;
}

function Collections({ slots }) {
  return <section className="section" id="collections"><div className="wrap">
    <div className="section-head">
      <div>
        <div className="eyebrow">Shop by collection</div>
        <h2>Safety for every working day.</h2>
        <p>Explore four specialist safety footwear collections, designed for different working environments and professional needs.</p>
      </div>
      <Link className="textlink" to="/collections">View All Safety Shoes <Icon name="arrow" action /></Link>
    </div>
    <div className="category-grid">
      {slots.map((slot, i) => {
        const base = COLLECTIONS[i];
        const category = slot.category;
        const [first, second] = twoLines(titleCase(category?.name || base.name));
        const art = slot.replaced && category?.imgURL ? getImageUrl(category.imgURL, URL) : `${A}${base.art}`;
        const text = slot.replaced ? (category?.description || base.text) : base.text;
        return <Link className="category" to={slot.link} key={base.key}>
          <div className="cat-art" data-no={`0${i + 1}`}><img src={art} alt={slot.replaced ? titleCase(category.name) : base.alt} loading="lazy" /></div>
          <div className="cat-info">
            <h3>{first}<br />{second}</h3>
            <p>{text}</p>
            <span className="textlink">Explore Collection <Icon name="arrow" action /></span>
          </div>
        </Link>;
      })}
    </div>
  </div></section>;
}


function Featured() {
  const dispatch = useDispatch();
  const user = useSelector(state => state.user.user);
  const wishlist = useSelector(state => state.wishlist?.wishlist || []);
  const categories = usePbdCategories();
  const { featuredProductIds } = useHomeCategories();
  const [tab, setTab] = useState('all');
  // Products the admin chose (in their order) show as one set and the tabs filter them; with none chosen,
  // each tab asks the catalogue for that category.
  const hand = featuredProductIds?.length > 0;
  const params = useMemo(() => {
    if (!featuredProductIds) return null;
    if (hand) return { limit: 16, ids: featuredProductIds.join(',') };
    return tab === 'all' ? { limit: 16 } : { limit: 16, categoryId: tab };
  }, [featuredProductIds, hand, tab]);
  const feed = useStorefrontFeed('/public/catalog', 'products', params);
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(null);
  const [status, setStatus] = useState('');
  // The frame around a photo takes the photo's own background colour, so there are no boxed edges.
  const [backgrounds, setBackgrounds] = useState({});
  const matchBackground = (image, id) => { const color = cornerColor(image); if (color) setBackgrounds(current => (current[id] === color ? current : { ...current, [id]: color })); };
  useEffect(() => { dispatch(getWishlist()); }, [dispatch, user?._id]);

  const tabCategories = hand ? categories.filter(item => feed.items.some(product => (product.category?._id || product.category) === item._id)) : categories;
  const filtered = hand && tab !== 'all' ? feed.items.filter(product => (product.category?._id || product.category) === tab) : feed.items;
  const limit = tab === 'all' && !expanded ? 8 : 16;
  const shown = filtered.slice(0, limit);

  async function toggle(product, saved) {
    setPending(product._id);
    try {
      await dispatch(saved ? deleteOneProductFromWishlist(product._id) : addToWishlist({ product })).unwrap();
      if (!saved) trackAddToWishlist(product);
      await dispatch(getWishlist()).unwrap();
      setStatus(`${product.name} ${saved ? 'removed from' : 'saved to'} your wishlist`);
    } catch {
      toast.error('Could not update your wishlist. Please try again.');
    } finally { setPending(null); }
  }

  return <section className="section model-shelf" id="featured-models" aria-labelledby="featured-title">
    <div className="wrap">
      <div className="section-head">
        <div>
          <div className="eyebrow">Featured safety footwear</div>
          <h2 id="featured-title">Find your next pair<span style={{ color: 'var(--lime)' }}>.</span></h2>
          <p>Discover selected PITBULL safety shoes. Compare styles and safety specifications to find footwear suited to your working environment.</p>
        </div>
        <Link className="textlink" to="/collections">Shop All Safety Shoes<Icon name="arrow" action /></Link>
      </div>
      <div className="model-tabs" aria-label="Filter featured footwear">
        {[{ _id: 'all', name: 'All', label: 'All' }, ...tabCategories].map(item => <button key={item._id} className="model-tab" type="button" aria-pressed={tab === item._id} onClick={() => { setTab(item._id); setExpanded(false); }}>{item.label.replace(/\s*safety\s*shoes\s*/i, '').trim() || item.label}</button>)}
      </div>
      {feed.status === 'loading' && <p className="pbd-note" role="status">Loading products…</p>}
      {feed.status === 'error' && <p className="pbd-note" role="status">The catalogue is temporarily unavailable.</p>}
      {feed.status === 'ready' && shown.length === 0 && <p className="pbd-note">No products in this collection yet.</p>}
      <div className="model-grid">
        {shown.map(product => {
          const saved = wishlist.some(item => (item?.product?._id || item?.product) === product._id);
          const categoryName = typeof product.category === 'object' ? titleCase(product.category?.name || '') : '';
          const badges = Array.isArray(product.safetyBadges) ? product.safetyBadges : [];
          return <article className="model-card" key={product._id}>
            <div className="model-photo">
              <Link className="model-image" style={backgrounds[product._id] ? { background: backgrounds[product._id] } : undefined} to={`/product/${product._id}`} aria-label={`View ${product.name}`}>
                {product.imageURL && <img src={getImageUrl(product.imageURL, URL)} alt={product.name} loading="lazy" width="800" height="800" crossOrigin="anonymous" onError={retryWithoutCors} onLoad={event => matchBackground(event.currentTarget, product._id)} />}
              </Link>
              <button className="model-wish" type="button" aria-pressed={saved} disabled={pending !== null} aria-label={`${saved ? 'Remove from' : 'Add to'} wishlist: ${product.name}`} onClick={() => toggle(product, saved)}><Icon name="heart" /></button>
            </div>
            <div className="model-body">
              {categoryName && <span className="mini">{categoryName}</span>}
              <h3>{product.name}</h3>
              {product.description && <p className="model-description">{sentenceCase(product.description)}</p>}
              {badges.length > 0 && <div className="model-marks" aria-label="Safety markings">{badges.map(code => <span className="model-mark" key={code}>{code}</span>)}</div>}
              <strong className="model-price">{product.price != null ? money(product.price, product.currency || 'EUR') : 'Request price'}<Was price={product.price} markup={product.raw?.markup} currency={product.currency || 'EUR'} /></strong>
              <Link className="btn ghost" to={`/product/${product._id}`}>View Product<Icon name="arrow" action /></Link>
            </div>
          </article>;
        })}
      </div>
      {tab === 'all' && !expanded && filtered.length > 8 && <div className="model-bottom"><button className="btn ghost" type="button" onClick={() => setExpanded(true)}>View all {filtered.length} products <Icon name="arrow" action /></button></div>}
      <span className="model-wish-status" role="status">{status}</span>
    </div>
  </section>;
}

function InfoStrip() {
  const tiles = [
    ['truck', 'Delivery information', 'Find shipping options and delivery information.', 'Delivery details', '/return-policy#shipping'],
    ['return', 'Returns & exchanges', 'Find guidance on returns, exchanges and refunds.', 'Returns policy', '/return-policy'],
    ['document', 'Safety specifications', 'Understand protection features before choosing a model.', 'Explore technology', '/technology-safety'],
    ['building', 'Corporate orders', 'Discuss footwear selection and quantities for your business.', 'Bulk enquiries', '#business'],
  ];
  return <section className="info-strip"><div className="wrap info-strip-grid">
    {tiles.map(([icon, title, text, label, to]) => <article className="info-tile" key={title}>
      <Icon name={icon} />
      <h3>{title}</h3>
      <p>{text}</p>
      {to.startsWith('#') ? <a className="textlink info-link" href={to} onClick={scrollTo(to.slice(1))}>{label}<Icon name="arrow" action /></a> : <Link className="textlink info-link" to={to}>{label}<Icon name="arrow" action /></Link>}
    </article>)}
  </div></section>;
}

// The admin's banner (picture and title), when one is set; otherwise the design's own.
const bannerImage = banner => {
  const image = (banner?.images || []).find(Boolean);
  if (!image) return null;
  return /^https?:\/\//i.test(image) ? image : `${URL}/img/${encodeURIComponent(image)}`;
};
const bannerTitle = banner => {
  const title = String(banner?.title || '').trim();
  return title && !/^Banner \d$/i.test(title) ? title : null;
};
const multiline = text => text.split('\n').map((line, i) => <React.Fragment key={i}>{i > 0 && <br />}{line}</React.Fragment>);

function Cinema({ id, name, alt, desktop, mobile, eyebrow, title, text, to, label, className, banner }) {
  const custom = bannerImage(banner);
  const customTitle = bannerTitle(banner);
  return <section className={`campaign cinema ${className}`} id={id} aria-label={name}>
    <div className="wrap cinema-frame">
      <div className="cinema-media"><picture>{!custom && <source media="(max-width: 850px)" srcSet={`${A}${mobile}`} />}<img src={custom || `${A}${desktop}`} alt={customTitle || alt} decoding="async" loading="lazy" /></picture></div>
      <div className="cinema-overlay" />
      <div className="cinema-content">
        <div className="eyebrow">{eyebrow}</div>
        <h2>{customTitle ? multiline(customTitle) : title}</h2>
        <p>{text}</p>
        <Link className="btn primary" to={to}>{label} <Icon name="arrow" action /></Link>
      </div>
    </div>
  </section>;
}

function Technology() {
  return <section className="section technology" id="technology"><div className="wrap tech-final">
    <div className="tech-final-head">
      <div><div className="eyebrow">Footwear technology</div><h2>Every detail<br />has a purpose.</h2></div>
      <p>From toe protection to outsole performance, understand the essential footwear features that help you select the right protection for your workplace.</p>
    </div>
    <div className="tech-feature-grid">
      {TECH.map(([icon, title, text]) => <article key={title}><Icon name={icon} /><h3>{title}</h3><p>{text}</p></article>)}
    </div>
    <div className="tech-final-foot">
      <p>Safety features and certifications vary by model. Refer to the product specifications before selecting footwear.</p>
      <Link className="textlink" to="/technology-safety">Explore Safety Technology <Icon name="arrow" action /></Link>
    </div>
  </div></section>;
}

function Finder({ slots }) {
  const [index, setIndex] = useState(0);
  const base = COLLECTIONS[index];
  const slot = slots[index];
  const name = titleCase(slot.category?.name || base.name);
  return <section className="section finder" id="footwear-finder"><div className="wrap finder-panel">
    <div className="finder-left">
      <div className="eyebrow">Find your footwear</div>
      <h2>Different jobs.<br />Different demands<span className="accent">.</span></h2>
      <p>Start with your working environment to discover a relevant safety footwear collection.</p>
      <div className="finder-options" role="group" aria-label="Choose your work environment">
        {COLLECTIONS.map((item, i) => <button key={item.key} className="finder-option" type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>
          <span className="finder-num">0{i + 1}</span><span>{item.finder}</span><span className="finder-arrow" aria-hidden="true"><Icon name="arrow" action /></span>
        </button>)}
      </div>
    </div>
    <div className="finder-result" aria-live="polite">
      <img src={`${A}${base.finderArt}`} alt={name} loading="lazy" />
      <div className="finder-result-copy">
        <span className="mini">Explore this collection</span>
        <h3>{name}</h3>
        <p>{base.finderText}</p>
        <Link className="btn primary" to={slot.link}>View Collection<Icon name="arrow" action /></Link>
      </div>
    </div>
    <p className="finder-note">Collection guidance only. Select the final model using your workplace risk assessment and the product’s verified safety specifications.</p>
  </div></section>;
}

function Brand() {
  return <section className="brand"><div className="wrap brand-grid">
    <article className="brand-card">
      <div className="eyebrow">About PITBULL</div>
      <h2>Safety is our foundation.</h2>
      <p>PITBULL brings together professional styling, practical design and workplace protection. Our four specialist footwear collections serve the diverse needs of modern working environments.</p>
      <Link className="textlink" to="/about-us">Discover PITBULL <Icon name="arrow" action /></Link>
    </article>
    <article className="brand-card">
      <div className="eyebrow">Quality &amp; specifications</div>
      <h2>Choose with confidence.</h2>
      <p>Make informed footwear decisions with clear specifications, material information and model-specific protection details.</p>
      <div className="quality-list">{['Applicable standards and classification', 'Material and protection details', 'Sizing and fit guidance'].map(item => <div key={item}><Icon name="check" />{item}</div>)}</div>
      <Link className="textlink quality-link" to="/faqs">Product &amp; sizing guidance<Icon name="arrow" action /></Link>
    </article>
  </div></section>;
}

function Faq() {
  return <section className="faq"><div className="wrap">
    <div className="section-head">
      <div>
        <div className="eyebrow">Frequently asked questions</div>
        <h2>Need more detail before you buy?</h2>
        <p>Find answers about safety footwear selection, protection features, sizing and orders.</p>
      </div>
      <Link className="textlink" to="/faqs">View all FAQs</Link>
    </div>
    <div className="faq-grid">{FAQS.map(([question, answer], i) => <details key={question} open={i === 0}><summary>{question}</summary><p>{answer}</p></details>)}</div>
  </div></section>;
}

function Support() {
  const cards = [['Need product guidance?', 'Talk to our team about your requirements.', 'Contact Us', '/contact-us'], ['Visit a showroom', 'Find your nearest PITBULL location.', 'Find Showrooms', '/contact-us'], ['Track your order', 'Check the progress of your purchase.', 'Track Order', '/track-order']];
  return <section className="support"><div className="wrap support-grid">
    {cards.map(([title, text, label, to]) => <div className="support-card" key={title}><div><h3>{title}</h3><p>{text}</p><Link to={to}>{label}</Link></div></div>)}
  </div></section>;
}

export default function HomeV2() {
  const { banners } = useBanner();
  const { slots } = useHomeCategories();
  return <div className="pbd pbd-page">
    <PbdHeader />
    <main id="main">
      <Hero />
      <Benefits />
      <Collections slots={slots} />
      <Featured />
      <InfoStrip />
      <Cinema banner={banners.banner1} className="cinema-sports" name="Sports Style Safety Shoes" alt="PITBULL sports style safety footwear campaign" desktop="campaign-sports-desktop.webp" mobile="campaign-sports-mobile.webp" eyebrow="Sports Style Safety Shoes" title={<>Move with<br />confidence<span className="accent">.</span></>} text="Sport-inspired styling for the demands of an active working day." to={slots[1].link} label="Explore Sports Style" />
      <Technology />
      <Finder slots={slots} />
      <Cinema banner={banners.banner2} className="cinema-industrial" name="Industrial Safety Shoes" alt="PITBULL industrial safety footwear campaign" desktop="campaign-industrial-desktop.webp" mobile="campaign-industrial-mobile.webp" eyebrow="Industrial Safety Shoes" title={<>Built for the<br />work ahead.</>} text="Explore industrial safety footwear for demanding workplaces, from manufacturing facilities to construction sites." to={slots[3].link} label="Explore Industrial" />
      <Brand />
      <Faq />
      <Cinema banner={banners.banner3} className="cinema-business" id="business" name="Corporate and distributor enquiries" alt="Business professionals reviewing safety footwear samples" desktop="campaign-corporate-desktop.webp" mobile="campaign-corporate-mobile.webp" eyebrow="Corporate & distributor enquiries" title={<>Equip your<br />entire team<span className="accent">.</span></>} text="Professional safety footwear solutions for businesses, contractors and distribution partners." to="/corporate-bulk" label="Request Bulk Quote" />
      <Support />
    </main>
    <PbdFooter />
    <PbdFloating />
  </div>;
}
