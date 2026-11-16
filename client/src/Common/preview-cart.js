const key = 'pitbull_preview_cart';
export function readPreviewCart() {
  try { const raw = sessionStorage.getItem(key); if (!raw) return null; const data = JSON.parse(raw); return Array.isArray(data) ? data : []; } catch { return []; }
}
export function writePreviewCart(items) {
  sessionStorage.setItem(key, JSON.stringify(items));
  window.dispatchEvent(new Event('preview_cart_updated'));
  return items;
}
export function readPreviewCartDiscount() { try { const raw = sessionStorage.getItem('pitbull_preview_discount'); return raw === null ? null : Math.max(0,Number(raw) || 0); } catch { return 0; } }
export function writePreviewCartDiscount(value) { sessionStorage.setItem('pitbull_preview_discount',String(value)); }
export function addPreviewCartItem(product, quantity, attributes) {
  const items = readPreviewCart() || [];
  const signature = value => JSON.stringify(Object.entries(value || {}).sort());
  const existing = items.find(item => item.product._id === product._id && signature(item.attributes) === signature(attributes));
  if (existing) existing.quantity = Math.min(99, existing.quantity + quantity);
  else items.push({product:{...product,imageURL:product.images[0]},quantity,attributes});
  return writePreviewCart(items);
}
export const cartReferenceItems = [
  {product:{_id:'preview-7',name:'PRODUCT 4',price:128.09,imageURL:'/images/home/product-premium-original.png',code:'PB-X01'},quantity:1,attributes:{Size:'42',Color:'Black/Neon Lime'},badges:['S3 SRC','HRO']},
  {product:{_id:'preview-4',name:'PRODUCT 1',price:128.10,imageURL:'/images/home/sport.jpg',code:'PB-ESD-01'},quantity:1,attributes:{Size:'41',Color:'Brown'},badges:['ESD']},
  {product:{_id:'preview-3',name:'PRODUCT 3',price:128.09,imageURL:'/images/home/esd.jpg',code:'PB-P02'},quantity:1,attributes:{Size:'43',Color:'Black'},badges:['S1P']},
];
export const cartSubtotal = items => Math.round(items.reduce((sum,item) => sum + Number(item.product?.price || 0) * Number(item.quantity || 0), 0) * 100) / 100;
export function previewCartOrder(items, discount = 0) {
  const subtotal = cartSubtotal(items);
  return { preview:true,orderId:'PREVIEW',currency:'EUR',items,subtotal,shipping:0,tax:0,taxIncluded:true,discount:Math.min(subtotal,discount),totalPrice:Math.round(Math.max(0,subtotal-discount)*100)/100 };
}
