import { previewCatalog } from './shop-catalog';
import { referenceProduct } from './product-reference';
import { dummyProduct } from './dummy-product';

export const previewProductPath = art => {
  const item = previewCatalog.find(p => p.art === art && p.id !== 'preview-1');
  return item ? `/product/${item.id}` : '/collections';
};

export function getPreviewProduct(id) {
  // Sample products exist only for local design work, never in production builds.
  if (!import.meta.env.DEV) return null;
  if (id === 'dummy') return dummyProduct;
  if (!id || ['pb3-performance-s3', 'preview', 'preview-1'].includes(id)) return referenceProduct;
  const item = previewCatalog.find(p => p.id === id);
  if (!item) return null;
  const footwear = ['safety-shoes', 'esd'].includes(item.category);
  return {
    _id: item.id, name: item.name, category: { name: item.eyebrow },
    description: item.description, preview: true, currency: 'EUR',
    price: ({ executive: 93, esd: 55, sport: 149, premium: 149 })[item.art] || 120,
    images: [item.image], colours: [[({executive:'Brown',esd:'Navy',sport:'Black / Lime',premium:'Tan'})[item.art] || 'Original',({executive:'#61422c',esd:'#203552',sport:'#9cff00',premium:'#b39464'})[item.art] || '#203552']],
    sizes: footwear ? [...item.sizes] : ['S', 'M', 'L', 'XL'], badges: [],
    specs: [['Product category', item.eyebrow], ['Style', item.name]],
    story: [item.description],
  };
}

export function previewCheckoutOrder(params) {
  const product = getPreviewProduct(params.get('product'));
  if (!params.get('product') || !product) return null;
  const requestedQuantity = Number(params.get('quantity'));
  const quantity = Number.isInteger(requestedQuantity) ? Math.max(1, Math.min(99, requestedQuantity)) : 1;
  const size = product.sizes.includes(params.get('size')) ? params.get('size') : product.sizes[0];
  const colour = product.colours.find(c => c[0] === params.get('colour'))?.[0] || product.colours[0][0];
  const subtotal = product.price * quantity, shipping = 15, tax = Math.round((subtotal + shipping) * .22 * 100) / 100;
  return { preview: true, orderId: 'PREVIEW', currency: 'EUR', items: [{product:{...product,imageURL:product.images[0]},quantity,attributes:{Size:size,Colour:colour}}], subtotal, shipping, tax, totalPrice: Math.round((subtotal + shipping + tax) * 100) / 100 };
}
