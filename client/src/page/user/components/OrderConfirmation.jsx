import React, { useEffect } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Check, Truck, Package, Home, ArrowRight } from 'lucide-react';
import { OrderItems, OrderTotals } from './CheckoutDesign';
import { confirmationExample } from './checkout-reference';
import { previewCheckoutOrder } from '../others/preview-products';
import './checkout-design.css';

export default function OrderConfirmation() {
  const location = useLocation(); const [params] = useSearchParams();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const preview = import.meta.env.DEV && params.get('preview') === '1';
  const orderParam = params.get('order') || '';
  const order = preview ? location.state?.previewOrder || previewCheckoutOrder(params) || confirmationExample : location.state;
  if (!order?.orderId && !order?._id) return <main className="oc-page"><section className="co-panel oc-missing"><h1>{orderParam ? 'Your order was received' : 'No order confirmation to display'}</h1><p>{orderParam ? `Your order ID is ${orderParam}. Use it to track your order at any time.` : 'Complete checkout to see your order here. If you already placed an order, track it with your order ID.'}</p><Link className="co-primary" to={orderParam ? `/track-order/${encodeURIComponent(orderParam)}` : '/track-order'}>Track your order</Link><p><Link to="/collections">Continue shopping →</Link></p></section></main>;
  const orderCode = order.publicId || order.orderId || order._id;
  const address = order.address || {};
  const currentStatus = String(order.status || 'order placed').toLowerCase();
  const statusIndex = /deliver/.test(currentStatus) ? 3 : /ship/.test(currentStatus) ? 2 : /process/.test(currentStatus) ? 1 : 0;
  const steps = [{ label:'Order Placed', Icon:Check },{ label:'Confirmed', Icon:Package },{ label:'Shipped', Icon:Truck },{ label:'Delivered', Icon:Home }];
  const deliveryDate = order.deliveryDate && !Number.isNaN(new Date(order.deliveryDate).getTime()) ? new Date(order.deliveryDate).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}) : null;
  return <main className="oc-page">
    {preview && <div className="co-preview">Design preview · Example confirmation only. No order has been placed or email sent. <Link to={`/checkout?${params.toString()}`}>Back to checkout preview</Link></div>}
    <section className="co-panel oc-hero"><div className="oc-check"><Check /></div><p className="oc-eyebrow">{preview ? 'ORDER RECEIVED · PREVIEW' : 'ORDER RECEIVED'}</p><h1>Thank you for your order.</h1><p>{preview ? 'This is how your confirmation will look after placing an order.' : 'We will email you as soon as your order is confirmed. Save your order ID to track it.'}</p><div className="oc-number">Order ID: <strong>{orderCode}</strong></div>{order.email && <p className="oc-email">{preview ? 'Example order email: ' : 'Order contact email: '}<span>{order.email}</span>.</p>}</section>
    <section className="co-panel oc-status"><h2>Order Status</h2><ol className="oc-tracker">{steps.map(({label,Icon},i)=><li key={label} className={i <= statusIndex ? 'active' : ''} aria-current={i === statusIndex ? 'step' : undefined}><span><Icon /></span>{label}</li>)}</ol></section>
    <div className="oc-bottom"><section className="co-panel" id="order-summary"><h2>Order Summary</h2>{order.items?.length ? <OrderItems items={order.items} currency={order.currency} detailed /> : <p>View your order details in your order history.</p>}<OrderTotals subtotal={order.subtotal ?? order.totalPrice} shipping={order.shipping ?? 0} tax={order.tax ?? 0} discount={order.discount ?? 0} total={order.totalPrice} currency={order.currency} taxIncluded={order.taxIncluded} /></section>
    <aside className="oc-side"><section className="co-panel oc-delivery"><h2>Delivery Details</h2><span>Estimated delivery</span><p>{preview ? '28–30 August · Example' : deliveryDate || 'To be confirmed'}</p><span>Shipping address</span>{address.address ? <address>{[address.firstName,address.lastName].filter(Boolean).join(' ')}<br />{address.address}<br />{address.pinCode} {address.city}{address.regionState && `, ${address.regionState}`}<br />{address.country}</address> : <p>See your order details for the delivery address.</p>}</section>
    <section className="co-panel oc-actions"><Link className="co-primary" to={preview ? '/track-order' : `/track-order/${encodeURIComponent(orderCode)}`}>Track order <ArrowRight size={18}/></Link><Link className="co-secondary" to="/collections">Continue shopping</Link><p>Need help? <Link to="/contact-us">CONTACT SUPPORT →</Link></p></section></aside></div>
  </main>;
}
