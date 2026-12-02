import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import axios from 'axios';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Check, Truck, Package, Home, ArrowRight } from 'lucide-react';
import { OrderItems, OrderTotals } from './CheckoutDesign';
import { confirmationExample } from './checkout-reference';
import { previewCheckoutOrder } from '../others/preview-products';
import { URL } from '../../../Common/api';
import { useSessionPending } from '../../../Common/session';
import './checkout-design.css';

// Rebuilds the confirmation view from a saved order (used after a refresh, when router state is gone).
function fromSavedOrder(order) {
  return {
    ...order, orderId: order.orderId || order._id, email: order.address?.email, authenticated: true,
    subtotal: order.subTotal,
    items: (order.products || []).map(item => ({
      _id: item._id, quantity: item.quantity, attributes: item.attributes || {},
      product: { ...(item.productId || {}), price: item.price },
    })),
  };
}

export default function OrderConfirmation() {
  const location = useLocation(); const [params] = useSearchParams();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const preview = import.meta.env.DEV && params.get('preview') === '1';
  const user = useSelector(state => state.user.user);
  const sessionPending = useSessionPending();
  const orderParam = params.get('order') || '';
  const stateOrder = preview ? location.state?.previewOrder || previewCheckoutOrder(params) || confirmationExample : location.state;
  const needsFetch = !preview && !stateOrder?.orderId && !stateOrder?._id && Boolean(orderParam) && Boolean(user);
  const [fetched, setFetched] = useState({ id: null, order: null, failed: false });
  useEffect(() => {
    if (!needsFetch) return;
    const controller = new AbortController();
    axios.get(`${URL}/user/order/${encodeURIComponent(orderParam)}`, { withCredentials: true, timeout: 10000, signal: controller.signal })
      .then(({ data }) => {
        if (!data.order) throw new Error('Order not found');
        setFetched({ id: orderParam, order: fromSavedOrder(data.order), failed: false });
      })
      .catch(() => { if (!controller.signal.aborted) setFetched({ id: orderParam, order: null, failed: true }); });
    return () => controller.abort();
  }, [needsFetch, orderParam]);
  const order = stateOrder?.orderId || stateOrder?._id ? stateOrder : fetched.id === orderParam ? fetched.order : null;
  const loadingSaved = !order && orderParam && !preview && (sessionPending || (needsFetch && fetched.id !== orderParam));
  if (loadingSaved) return <main className="oc-page"><section className="co-panel oc-missing" role="status"><h1>Loading your order…</h1></section></main>;
  if (!order?.orderId && !order?._id) return <main className="oc-page"><section className="co-panel oc-missing"><h1>{orderParam ? 'Your order was received' : 'No order confirmation to display'}</h1><p>{orderParam ? 'We could not show the confirmation again on this page. Your confirmation email has the full order details, and you can track the order at any time.' : 'Complete checkout to see your order here. If you already placed an order, sign in to view your order history.'}</p>{user ? <Link className="co-primary" to="/my-orders">View my orders</Link> : <Link className="co-primary" to={orderParam ? `/track-order/${encodeURIComponent(orderParam)}` : '/track-order'}>Track your order</Link>}<p>{!user && <><Link to={`/login?${new URLSearchParams({ redirect: '/my-orders' })}`}>Sign in to view my orders</Link> · </>}<Link to="/collections">Continue shopping →</Link></p></section></main>;
  const address = order.address || {};
  const currentStatus = String(order.status || 'order placed').toLowerCase();
  const statusIndex = /deliver/.test(currentStatus) ? 3 : /ship/.test(currentStatus) ? 2 : /process/.test(currentStatus) ? 1 : 0;
  const steps = [{ label:'Order Placed', Icon:Check },{ label:'Processing', Icon:Package },{ label:'Shipped', Icon:Truck },{ label:'Delivered', Icon:Home }];
  const deliveryDate = order.deliveryDate && !Number.isNaN(new Date(order.deliveryDate).getTime()) ? new Date(order.deliveryDate).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}) : null;
  const viewOrder = preview ? '#order-summary' : order.authenticated ? `/dashboard/order-history/detail/${order._id || order.orderId}` : '#order-summary';
  return <main className="oc-page">
    {preview && <div className="co-preview">Design preview · Example confirmation only. No order has been placed or email sent. <Link to={`/checkout?${params.toString()}`}>Back to checkout preview</Link></div>}
    <section className="co-panel oc-hero"><div className="oc-check"><Check /></div><p className="oc-eyebrow">{preview ? 'ORDER CONFIRMED · PREVIEW' : 'ORDER CONFIRMED'}</p><h1>Thank you for your order.</h1><p>{preview ? 'This is how your confirmation will look after placing an order.' : 'Your order has been successfully placed and is now being processed.'}</p><div className="oc-number">Order Number: <strong>#{order.orderId || order._id}</strong></div>{order.email && <p className="oc-email">{preview ? 'Example order email: ' : 'Order contact email: '}<span>{order.email}</span>.</p>}</section>
    <section className="co-panel oc-status"><h2>Order Status</h2><ol className="oc-tracker">{steps.map(({label,Icon},i)=><li key={label} className={i <= statusIndex ? 'active' : ''} aria-current={i === statusIndex ? 'step' : undefined}><span><Icon /></span>{label}</li>)}</ol></section>
    <div className="oc-bottom"><section className="co-panel" id="order-summary"><h2>Order Summary</h2>{order.items?.length ? <OrderItems items={order.items} currency={order.currency} detailed /> : <p>View your order details in your order history.</p>}<OrderTotals subtotal={order.subtotal ?? order.totalPrice} shipping={order.shipping ?? 0} tax={order.tax ?? 0} discount={order.discount ?? 0} total={order.totalPrice} currency={order.currency} taxIncluded={order.taxIncluded} /></section>
    <aside className="oc-side"><section className="co-panel oc-delivery"><h2>Delivery Details</h2><span>Estimated delivery</span><p>{preview ? '28–30 August · Example' : deliveryDate || 'To be confirmed'}</p><span>Shipping address</span>{address.address ? <address>{[address.firstName,address.lastName].filter(Boolean).join(' ')}<br />{address.address}<br />{address.pinCode} {address.city}{address.regionState && `, ${address.regionState}`}<br />{address.country}</address> : <p>See your order details for the delivery address.</p>}</section>
    <section className="co-panel oc-actions">{viewOrder.startsWith('#') ? <a className="co-primary" href={viewOrder}>View order <ArrowRight size={18}/></a> : <Link className="co-primary" to={viewOrder}>View order <ArrowRight size={18}/></Link>}<Link className="co-secondary" to="/collections">Continue shopping</Link><p>Need help? <Link to="/contact-us">CONTACT SUPPORT →</Link></p></section></aside></div>
  </main>;
}
