import React, { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { OrderItems, OrderTotals } from './CheckoutDesign';
import { confirmationExample } from './checkout-reference';
import { previewCheckoutOrder } from '../others/preview-products';
import PbdPage from '@/components/pbd/PbdPage';
import Icon from '@/components/pbd/PbdIcon';

// Layout and classes follow the design reference pages/order-confirmation.html.
export default function OrderConfirmation() {
  const location = useLocation(); const [params] = useSearchParams();
  const [copied, setCopied] = useState('');
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const preview = import.meta.env.DEV && params.get('preview') === '1';
  const orderParam = params.get('order') || '';
  const order = preview ? location.state?.previewOrder || previewCheckoutOrder(params) || confirmationExample : location.state;
  const crumb = <nav className="oc-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><span aria-current="page">Order confirmation</span></nav>;

  if (!order?.orderId && !order?._id) return <PbdPage base="oc-page">
    {crumb}
    <section className="oc-hero" aria-labelledby="oc-title">
      <div className="oc-check"><Icon name="package-track" /></div>
      <div>
        <div className="eyebrow">{orderParam ? 'ORDER RECEIVED' : 'ORDER CONFIRMATION'}</div>
        <h1 id="oc-title">{orderParam ? 'Your order was received' : 'No order to display'}<span>.</span></h1>
        <p>{orderParam ? `Your order ID is ${orderParam}. Use it to track your order at any time.` : 'Complete checkout to see your order here. If you already placed an order, track it with your order ID.'}</p>
        <div className="v1-actions" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 16 }}>
          <Link className="btn primary" to={orderParam ? `/track-order/${encodeURIComponent(orderParam)}` : '/track-order'}>Track your order <Icon name="arrow" /></Link>
          <Link className="btn ghost" to="/collections">Continue shopping <Icon name="arrow" /></Link>
        </div>
      </div>
    </section>
  </PbdPage>;

  const orderCode = order.publicId || order.orderId || order._id;
  const address = order.address || {};
  const status = String(order.status || 'received');
  const deliveryDate = order.deliveryDate && !Number.isNaN(new Date(order.deliveryDate).getTime()) ? new Date(order.deliveryDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const orderDate = order.createdAt && !Number.isNaN(new Date(order.createdAt).getTime()) ? new Date(order.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(String(orderCode)); setCopied('Order ID copied.'); } catch { setCopied('Copy is unavailable. Please copy the Order ID manually.'); }
  };
  const trackTo = preview ? '/track-order' : `/track-order/${encodeURIComponent(orderCode)}`;

  return <PbdPage base="oc-page">
    {crumb}
    <nav className="oc-progress" aria-label="Checkout progress"><span>Shopping Cart</span><Icon name="chevron" /><span>Checkout</span><Icon name="chevron" /><strong aria-current="step">Order confirmation</strong></nav>
    {preview && <div className="oc-preview"><span>Design preview · Example confirmation only. No order has been placed or email sent. <Link to={`/checkout?${params.toString()}`}>Back to checkout preview</Link></span></div>}
    <section className="oc-hero" aria-labelledby="oc-title">
      <div className="oc-check"><Icon name="check" /></div>
      <div>
        <div className="eyebrow">ORDER RECEIVED</div>
        <h1 id="oc-title">Thank you for your order<span>.</span></h1>
        <p>{order.email ? `We will email ${order.email} as your order is confirmed. Keep your Order ID for tracking and support.` : 'Your order has been received. Keep your Order ID for tracking and support.'}</p>
      </div>
    </section>
    <div className="oc-layout">
      <div className="oc-left">
        <section className="oc-panel" aria-labelledby="oc-ref-title">
          <h2 id="oc-ref-title">Order details.</h2>
          <div className="oc-ref">
            <div><span className="oc-label">Order ID</span><strong className="oc-code">{orderCode}</strong><p className="oc-copy-feedback" aria-live="polite">{copied}</p></div>
            <button className="btn ghost oc-copy" type="button" onClick={copy}><Icon name="document" />Copy Order ID</button>
          </div>
          <div className="oc-meta">
            {orderDate && <div><span className="oc-label">Order date</span><strong>{orderDate}</strong></div>}
            <div><span className="oc-label">Order status</span><strong className="oc-status">{status.charAt(0).toUpperCase() + status.slice(1)}</strong></div>
            <div><span className="oc-label">Payment method</span><strong>Pay on delivery</strong></div>
            <div><span className="oc-label">Payment status</span><strong className="oc-status pending">Due on delivery</strong></div>
          </div>
          <p className="oc-payment-note">No online payment was taken. Payment is collected when your order is delivered.</p>
        </section>
        <section className="oc-panel" aria-labelledby="oc-delivery-title">
          <h2 id="oc-delivery-title">Delivery.</h2>
          <div className="oc-address">
            <div><h3>Delivery address</h3>{address.address ? <p>{[address.firstName, address.lastName].filter(Boolean).join(' ')}<br />{address.address}<br />{address.pinCode} {address.city}{address.regionState && `, ${address.regionState}`}<br />{address.country}</p> : <p>See your order details for the delivery address.</p>}</div>
            <div><h3>Contact</h3><p>{order.email || 'Provided at checkout'}</p></div>
            <div><h3>Estimated delivery</h3><p>{preview ? '28–30 August · Example' : deliveryDate || 'To be confirmed'}</p></div>
          </div>
        </section>
        <section className="oc-panel oc-next" aria-labelledby="oc-next-title">
          <h2 id="oc-next-title">What happens next?</h2>
          <p>Your order will be prepared after validation. Tracking information becomes available when the parcel is dispatched.</p>
          <Link className="btn primary" to={trackTo}><span><Icon name="package-track" /> Track order</span><Icon name="arrow" /></Link>
          <Link className="oc-link" to="/collections">Continue shopping <span aria-hidden="true">→</span></Link>
        </section>
      </div>
      <aside className="oc-panel oc-summary" aria-labelledby="oc-summary-title" id="order-summary">
        <h2 id="oc-summary-title">Order summary.</h2>
        {order.items?.length ? <OrderItems items={order.items} currency={order.currency} variant="oc" /> : <p className="oc-note">View your order details on the track order page.</p>}
        <OrderTotals variant="oc" subtotal={order.subtotal ?? order.totalPrice} shipping={order.shipping ?? 0} tax={order.tax ?? 0} discount={order.discount ?? 0} total={order.totalPrice} currency={order.currency} taxIncluded={order.taxIncluded} />
        <div className="oc-actions"><button className="btn ghost" type="button" onClick={() => window.print()}><Icon name="document" />Print summary</button></div>
        <div className="oc-help"><Icon name="headset" /><div>Need assistance?<br /><Link to="/contact-us">Contact our team</Link></div></div>
      </aside>
    </div>
  </PbdPage>;
}
