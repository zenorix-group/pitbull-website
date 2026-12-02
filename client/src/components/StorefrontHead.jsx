import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import pages from '@/storefront-pages.json';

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
    const page = Object.hasOwn(pages, path) ? pages[path] : null;
    const params = new URLSearchParams(search);
    applyHead({
      ...(page || { title: 'PITBULL' }),
      url: page && new URL(path, storefrontOrigin()).href,
      noindex: !page || params.has('preview') || params.has('search'),
    });
  }, [pathname, search]);
  return null;
}

export function useProductHead({ id, product, preview, loadState, image, currency }) {
  useEffect(() => {
    if (preview) {
      applyHead({ title: 'Product Preview | PITBULL', noindex: true });
      return;
    }
    const canonicalId = id?.toLowerCase();
    if (loadState === 'loading' || product?._id !== canonicalId) {
      const currentCanonical = document.querySelector('link[rel="canonical"]')?.href;
      const target = new URL(`/product/${canonicalId}`, storefrontOrigin()).href;
      if (loadState === 'loading' && currentCanonical === target) return;
      applyHead({
        title: loadState === 'loading' ? 'PITBULL' : 'Product Unavailable | PITBULL',
        noindex: loadState === 'missing',
      });
      return;
    }
    const url = new URL(`/product/${canonicalId}`, storefrontOrigin()).href;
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
  }, [id, product, preview, loadState, image, currency]);
}
