export const checkoutExample = {
  preview: true, orderId: 'PB-10482', currency: 'EUR', email: 'name@example.com',
  items: [
    { product: { name: 'PRODUCT 1', imageURL: '/images/home/sport.jpg', price: 149 }, quantity: 1, attributes: { Size: 'L' } },
    { product: { name: 'PRODUCT 2', imageURL: '/images/home/esd.jpg', price: 55 }, quantity: 2, attributes: { Size: 'M' } },
  ],
  subtotal: 259, shipping: 15, tax: 60.28, totalPrice: 334.28,
  address: { firstName: 'John', lastName: 'Smith', address: 'Via Roma 24', city: 'Milan', regionState: 'MI', pinCode: '20121', country: 'Italy' },
};
export const confirmationExample = {
  ...checkoutExample,
  items: [
    { product: { name: 'PRODUCT 1', imageURL: '/images/home/executive.jpg', price: 245 }, quantity: 1, attributes: { Size: '42', Color: 'Onyx/Lime' } },
    { product: { name: 'PRODUCT 2', imageURL: '/images/home/esd.jpg', price: 93 }, quantity: 1, attributes: { Tint: 'Dark', Frame: 'Carbon' } },
  ],
  subtotal: 338, shipping: 0, tax: 0, taxIncluded: true, totalPrice: 338,
};
export const money = (value, currency = 'AED') => new Intl.NumberFormat(currency === 'EUR' ? 'en-IE' : 'en-AE', { style: 'currency', currency }).format(Number(value) || 0).replace('AED', '⃃');
