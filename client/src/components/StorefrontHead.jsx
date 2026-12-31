import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import pages from '@/storefront-pages.json';
import { titleFromSlug } from '@/lib/slug';

// Pages search engines should not list still need a clear browser tab title.
const privateTitles = [
  [/^\/cart$/, 'Your Cart'],
  [/^\/checkout$/, 'Checkout'],
  [/^\/wishlist$/, 'Your Wishlist'],
  [/^\/search$/, 'Search'],
  [/^\/account$/, 'My Account'],
  [/^\/terms-conditions$/, 'Terms & Conditions'],
  [/^\/privacy-cookies$/, 'Privacy & Cookies'],
  [/^\/shipping-delivery$/, 'Shipping & Delivery'],
  [/^\/size-guide$/, 'Size Guide'],
  [/^\/technology-safety$/, 'Technology & Safety'],
  [/^\/withdrawal-form$/, 'Withdrawal Form'],
  [/^\/corporate-bulk$/, 'Corporate & Bulk Enquiries'],
  [/^\/track-order(\/|$)/, 'Track Your Order'],
  [/^\/order-confirmation$/, 'Order Confirmation'],
  [/^\/recover-cart$/, 'Restore Your Cart'],
  [/^\/forgot-password$/, 'Reset Password'],
  [/^\/admin\/login$/, 'Admin Sign In'],
  [/^\/admin$/, 'Dashboard'],
  [/^\/admin\/products$/, 'Products'],
  [/^\/admin\/products\/add$/, 'Add Product'],
  [/^\/admin\/products\/edit\//, 'Edit Product'],
  [/^\/admin\/categories$/, 'Categories'],
  [/^\/admin\/categories\/create$/, 'Add Category'],
  [/^\/admin\/categories\/edit\//, 'Edit Category'],
  [/^\/admin\/orders$/, 'Orders'],
  [/^\/admin\/orders\/pending$/, 'Pending Orders'],
  [/^\/admin\/order\/create$/, 'Create Order'],
  [/^\/admin\/order\//, 'Order Details'],
  [/^\/admin\/orders\/return-requests$/, 'Return Requests'],
  [/^\/admin\/orders\/return-requests\/detail\//, 'Return Request'],
  [/^\/admin\/manageadmins$/, 'Manage Admins'],
  [/^\/admin\/manageadmins\/create$/, 'Add Admin'],
  [/^\/admin\/coupon$/, 'Coupons'],
  [/^\/admin\/coupon\/create$/, 'Add Coupon'],
  [/^\/admin\/coupon\/edit\//, 'Edit Coupon'],
  [/^\/admin\/banner$/, 'Banners'],
  [/^\/admin\/faqs$/, 'FAQs'],
  [/^\/admin\/announcement$/, 'Announcements'],
  [/^\/admin\/payments$/, 'Payments'],
  [/^\/admin\/payments\/create$/, 'Add Payment'],
  [/^\/admin\/customers$/, 'Customers'],
  [/^\/admin\/enquiries$/, 'Enquiries'],
  [/^\/admin\/reports$/, 'Reports'],
  [/^\/admin\/managers(\/|$)/, 'Managers'],
  [/^\/admin\/settings$/, 'Settings'],
  [/^\/admin\/settings\/markets$/, 'Markets'],
  [/^\/admin\/settings\/rewards$/, 'Reward Settings'],
  [/^\/admin\/settings\/cart-recovery$/, 'Cart Recovery'],
  [/^\/admin\/homepage$/, 'Homepage'],
  [/^\/admin\/help$/, 'Help'],
  [/^\/manager$/, 'Manager Dashboard'],
  [/^\/manager\/enquiries$/, 'Manager Enquiries'],
  [/^\/manager\/enquiries\/edit\//, 'Edit Stock'],
  [/^\/manager\/orders$/, 'Manager Orders'],
  [/^\/manager\/orders\/detail\//, 'Order Details'],
  [/^\/manager\/help$/, 'Help'],
];

// Old shop links that filter by a product group.
const groupTitles = {
  'safety-shoes': 'Safety Shoes', 'work-shoes': 'Work Wear', 'work-wear': 'Work Wear',
  ppe: 'PPE', esd: 'ESD Safety Shoes', accessories: 'Accessories',
};

function pageFor(path, params) {
  if (path === '/storefront') return pages['/'];
  const category = /^\/collections\/([a-z0-9-]+)$/.exec(path)?.[1];
  const group = path === '/collections' ? groupTitles[params.get('category')] : null;
  const name = category ? titleFromSlug(category) : group;
  if (name) return { title: `${name} | PITBULL`, description: `Shop PITBULL ${name}.` };
  return Object.hasOwn(pages, path) ? pages[path] : null;
}

function storefrontOrigin() {
  const configured = document.querySelector('meta[name="pitbull-storefront-origin"]')?.content;
  return configured || window.location.origin;
}

function applyHead({ title, description, url, image, type = 'website', noindex, schema }) {
  document.head.querySelectorAll('[data-storefront-seo],[data-default-seo]').forEach(node => node.remove());
  document.title = title;
  const add = (tag, attributes, text) => {
    const element = document.createElement(tag);
    element.setAttribute('data-storefront-seo', '');
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    if (text) element.textContent = text;
    document.head.appendChild(element);
  };
  const meta = (attribute, name, content) => {
    if (content) add('meta', { [attribute]: name, content });
  };
  if (url) add('link', { rel: 'canonical', href: url });
  if (noindex) meta('name', 'robots', 'noindex, follow');
  meta('name', 'description', description);
  meta('property', 'og:title', title);
  meta('property', 'og:description', description);
  meta('property', 'og:url', url);
  meta('property', 'og:image', image);
  meta('property', 'og:type', type);
  meta('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
  meta('name', 'twitter:title', title);
  meta('name', 'twitter:description', description);
  meta('name', 'twitter:image', image);
  if (schema) add('script', { type: 'application/ld+json' }, JSON.stringify(schema));
}

export function StorefrontHead() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    const path = (pathname.replace(/\/+$/, '') || '/').toLowerCase();
    if (path === '/product' || /^\/product\/[^/]+$/.test(path)) return;
    const params = new URLSearchParams(search);
    const page = pageFor(path, params);
    const privateTitle = !page && privateTitles.find(([pattern]) => pattern.test(path))?.[1];
    applyHead({
      ...(page || { title: privateTitle ? `${privateTitle} | PITBULL` : /^\/(admin|manager)\//.test(path) ? 'PITBULL' : 'Page Not Found | PITBULL' }),
      url: page && new URL(path, storefrontOrigin()).href,
      noindex: !page || params.has('preview') || params.has('search'),
    });
  }, [pathname, search]);
  return null;
}

export function useProductHead({ id, slug, product, preview, loadState, image, currency }) {
  useEffect(() => {
    if (preview) {
      applyHead({ title: 'Product Preview | PITBULL', noindex: true });
      return;
    }
    const canonicalId = id?.toLowerCase();
    const address = slug || canonicalId;
    if (loadState === 'loading' || product?._id !== canonicalId) {
      const currentCanonical = document.querySelector('link[rel="canonical"]')?.href;
      const target = new URL(`/product/${address}`, storefrontOrigin()).href;
      if (loadState === 'loading' && currentCanonical === target) return;
      applyHead({
        title: loadState === 'loading' ? 'PITBULL' : 'Product Unavailable | PITBULL',
        noindex: loadState === 'missing',
      });
      return;
    }
    const url = new URL(`/product/${address}`, storefrontOrigin()).href;
    const description = product.description?.replace(/\s+/g, ' ').trim().slice(0, 160);
    const absoluteImage = image && new URL(image, window.location.origin).href;
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      url,
      ...(description && { description }),
      ...(absoluteImage && { image: absoluteImage }),
      ...(product.sku && { sku: product.sku }),
      brand: { '@type': 'Brand', name: 'PITBULL' },
    };
    if (Number.isFinite(product.price) && product.price >= 0) {
      schema.offers = {
        '@type': 'Offer',
        url,
        price: product.price,
        priceCurrency: currency,
        availability: product.status !== 'out of stock' && product.stockQuantity > 0
          ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      };
    }
    applyHead({ title: `${product.name} | PITBULL`, description, url, image: absoluteImage, type: 'product', schema });
  }, [id, slug, product, preview, loadState, image, currency]);
}
