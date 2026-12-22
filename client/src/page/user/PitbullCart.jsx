import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Minus, Plus, Heart, Trash2, Truck, Tag, LockKeyhole, BadgeCheck, ArrowLeftRight, ArrowRight, CheckCircle2, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';
import { getCart, incrementCount, decrementCount, deleteOneProduct, applyCoupon, removeCoupon } from '../../redux/actions/user/cartActions';
import { addToWishlist, getWishlist } from '../../redux/actions/user/wishlistActions';
import { getImageUrl } from '../../Common/functions';
import { URL } from '../../Common/api';
import { readPreviewCart, writePreviewCart, readPreviewCartDiscount, writePreviewCartDiscount, cartReferenceItems, cartSubtotal, previewCartOrder } from '../../Common/preview-cart';
import { money } from './components/checkout-reference';
import { usePendingGuestPayment } from './pendingPayment';
import PendingPaymentBanner from './PendingPaymentBanner';
import PbdPage from '@/components/pbd/PbdPage';
import Icon from '@/components/pbd/PbdIcon';
import './cart-v2.css';

export default function PitbullCart() {
  const [params] = useSearchParams(); const preview = import.meta.env.DEV && params.get('preview') === '1';
  const dispatch = useDispatch(), navigate = useNavigate();
  const user = null; // Guest-only store: always the guest cart and the public checkout.
  const state = useSelector(s => s.cart);
  const previousPayment = usePendingGuestPayment(!preview && !user);
  const [samples, setSamples] = useState(() => readPreviewCart() ?? cartReferenceItems);
  const [pending, setPending] = useState(null), [delivery, setDelivery] = useState(''), [code, setCode] = useState('');
  const [deliveryQuote, setDeliveryQuote] = useState(null);
  const [sampleDiscount, setSampleDiscount] = useState(() => readPreviewCartDiscount() ?? (preview && !readPreviewCart() ? 50 : 0));
  useEffect(() => { if (preview) writePreviewCartDiscount(sampleDiscount); }, [preview,sampleDiscount]);
  useEffect(() => { window.scrollTo(0,0); if (preview) { if (readPreviewCart() === null) writePreviewCart(samples); } else dispatch(getCart()); }, [preview, dispatch]);
  const items = preview ? samples : state.cart || [];
  const count = items.reduce((sum,item) => sum + Number(item.quantity || 0), 0);
  const subtotal = cartSubtotal(items), currency = preview ? 'EUR' : 'EUR';
  const discount = preview ? Math.min(subtotal,sampleDiscount) : state.couponType === 'percentage' ? subtotal * Number(state.discount || 0) / 100 : Number(state.discount || 0);
  const quoteItems = items.map(item => ({ productId: item.product?._id || item.product, quantity: item.quantity, attributes: item.attributes || {} }));
  const deliveryKey = JSON.stringify([quoteItems, state.appliedCoupons?.map(coupon => coupon.code)]);
  const estimate = deliveryQuote?.key === deliveryKey ? deliveryQuote.quote : null;
  const shipping = estimate?.currency === 'EUR' ? estimate.shipping : 0;
  const tax = estimate?.currency === 'EUR' && !estimate.taxIncluded ? estimate.tax : 0;
  const total = Math.max(0, subtotal - discount + shipping + tax);
  const persistSamples = next => { writePreviewCart(next); setSamples(next); };
  const guestChange = (index, delta, remove) => {
    const next = items.flatMap((item,i) => i !== index ? [item] : remove ? [] : [{...item,quantity:Math.max(1,Number(item.quantity)+delta)}]);
    localStorage.setItem('guest_cart',JSON.stringify(next)); window.dispatchEvent(new Event('guest_cart_updated')); dispatch(getCart());
  };
  async function change(index, delta = 0, remove = false) {
    if (pending !== null) return;
    const item = items[index]; const stock = preview ? 99 : Number(item.product?.stockQuantity ?? Infinity);
    const limits = (item.product?.attributes || []).filter(a => item.attributes?.[a.name] === String(a.value) && Number.isFinite(Number(a.quantity))).map(a => Number(a.quantity));
    if (!remove && delta > 0 && item.quantity + 1 > Math.min(stock,...limits)) return toast.error('No more stock is available for this selection.');
    if (preview) { persistSamples(samples.flatMap((entry,i) => i !== index ? [entry] : remove ? [] : [{...entry,quantity:Math.max(1,entry.quantity+delta)}])); return; }
    if (!user) { guestChange(index,delta,remove); return; }
    setPending(index);
    try {
      const args = {cartId:state.cartId, productId:item.product._id, itemId:item._id};
      await dispatch(remove ? deleteOneProduct(args) : delta > 0 ? incrementCount(args) : decrementCount(args)).unwrap();
    } catch (error) { toast.error(typeof error === 'string' ? error : 'Could not update your cart.'); } finally { setPending(null); }
  }
  async function move(index) {
    if (pending !== null) return;
    const item = items[index];
    if (preview) {
      const saved = JSON.parse(sessionStorage.getItem('pitbull_preview_wishlist') || '[]');
      sessionStorage.setItem('pitbull_preview_wishlist', JSON.stringify([...saved.filter(p => p.product._id !== item.product._id),item]));
      persistSamples(samples.filter((_,i) => i !== index)); toast.success('Moved to preview wishlist.'); return;
    }
    setPending(index);
    try { await dispatch(addToWishlist({product:item.product})).unwrap(); dispatch(getWishlist()); if (!user) guestChange(index,0,true); else await dispatch(deleteOneProduct({cartId:state.cartId,productId:item.product._id,itemId:item._id})).unwrap(); toast.success('Moved to wishlist.'); } catch { toast.error('Could not move this item. Your cart has been kept.'); } finally { setPending(null); }
  }
  const checkDelivery = async e => {
    e.preventDefault();
    setDeliveryQuote(null);
    if (preview) return setDelivery('Design preview: delivery availability is confirmed at checkout.');
    setDelivery('Checking delivery…');
    try {
      const { data } = await axios.post(`${URL}/${user ? 'user' : 'public'}/checkout/quote`, {
        country: 'AE', items: quoteItems,
      }, { withCredentials: true, timeout: 20000 });
      setDeliveryQuote({ key: deliveryKey, quote: data.quote });
      setDelivery('');
    } catch (error) {
      setDelivery(error.response?.data?.error || 'The delivery estimate is unavailable.');
    }
  };
  const apply = async e => {
    e.preventDefault(); if (!code.trim()) return toast.error('Enter a coupon code.');
    if (preview) { if (code.trim().toUpperCase() === 'PREVIEW50') { setSampleDiscount(50); setCode(''); } else toast('Use PREVIEW50 to try the sample discount.'); return; }
    if (!user) return toast.error('Enter your discount code at checkout.');
    setPending('coupon'); try { await dispatch(applyCoupon(code.trim())).unwrap(); setCode(''); } catch (error) { toast.error(typeof error === 'string' ? error : 'Could not apply this coupon.'); } finally { setPending(null); }
  };
  const checkout = () => {
    if (!items.length) return;
    if (preview) navigate('/checkout?preview=1&cart=1',{state:{previewOrder:previewCartOrder(samples,discount)}});
    else navigate('/checkout');
  };
  return <PbdPage base="cart-page">
    <nav className="cart-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/collections">Shop</Link><span>/</span><span aria-current="page">Shopping Cart</span></nav>
    <PendingPaymentBanner {...previousPayment} />
    <div className="cart-top"><div><div className="eyebrow">YOUR SELECTION</div><h1>Shopping cart<span className="dot">.</span></h1><p>Review your selected products and sizes before checkout.</p></div><Link className="cart-back" to="/collections"><Icon name="arrow" />Continue shopping</Link></div>
    {preview && <p className="cart-demo">Design preview · Sample cart only. No real order or payment will be created. <Link to="/cart">View actual cart</Link> · <button type="button" className="cart-undo" onClick={() => {persistSamples(cartReferenceItems);setSampleDiscount(50);}}>Reset sample cart</button></p>}
    {!preview && state.loading ? <div className="cart-empty" role="status"><div><h2>Loading your cart…</h2></div></div> : !preview && state.error && !items.length ? <div className="cart-empty" role="alert"><div><h2>Your cart could not be loaded.</h2><p>{state.error}</p><button className="btn primary" type="button" onClick={() => dispatch(getCart())}>Retry</button></div></div> : !items.length ? <div className="cart-empty"><div><Icon name="bag" /><h2>Your cart is empty.</h2><p>Explore our safety footwear collections.</p><Link className="btn primary" to="/collections">Explore products <Icon name="arrow" /></Link></div></div> : <div className="cart-layout">
      <section className="cart-lines" aria-label="Cart items">
        <div className="cart-lines-head"><strong>{count} {count === 1 ? 'pair' : 'pairs'} in your cart</strong><span>Line total</span></div>
        {items.map((item,index) => {
          const p = item.product || {}, source = p.imageURL || p.image, image = source?.startsWith('/') ? source : source ? getImageUrl(source,URL) : null;
          const href = `/product/${p._id}`; const unavailable = !preview && (p.stockQuantity !== undefined && Number(p.stockQuantity) < item.quantity);
          const category = typeof p.category === 'object' ? p.category?.name : p.category;
          const attrs = Object.entries(item.attributes || {}).map(([k,v]) => `${k}: ${v}`).join(' · ');
          return <article className="cart-line" key={item._id || `${p._id}-${index}`}>
            <Link className="cart-photo" to={href} aria-label={`View ${p.name || 'product'}`}>{image ? <img src={image} alt={p.name || 'Product'} width="128" height="128"/> : <Icon name="bag" />}</Link>
            <div className="cart-info">
              {category && <div className="cart-cat">{category}</div>}
              <h2><Link to={href}>{p.name || 'Product unavailable'}</Link></h2>
              {(p.sku || p.code) && <div className="cart-meta">SKU: {p.sku || p.code}</div>}
              {attrs && <div className="cart-meta">{attrs}</div>}
              <p className="cart-stock">{unavailable ? 'Check availability' : preview || p.stockQuantity !== undefined ? 'In stock' : 'Availability at checkout'}</p>
              <p className="cart-price">{money(Number(p.price),currency)} per pair</p>
              <div className="cart-line-actions">
                <div className="cart-qty">
                  <button type="button" aria-label={`Decrease quantity for ${p.name}`} onClick={() => change(index,-1)} disabled={item.quantity <= 1 || pending !== null}><Icon name="minus" /></button>
                  <output aria-label={`${p.name} quantity`}>{item.quantity}</output>
                  <button type="button" aria-label={`Increase quantity for ${p.name}`} onClick={() => change(index,1)} disabled={pending !== null || (preview && item.quantity >= 99)}><Icon name="plus" /></button>
                </div>
                <button type="button" className="cart-remove" onClick={() => move(index)} disabled={pending !== null}>Move to wishlist</button>
                <button type="button" className="cart-remove" aria-label={`Remove ${p.name} from cart`} onClick={() => change(index,0,true)} disabled={pending !== null}>Remove</button>
              </div>
            </div>
            <div className="cart-total">{money(Number(p.price)*item.quantity,currency)}</div>
          </article>;
        })}
        <div className="cart-support">
          <Link to="/return-policy#shipping"><Icon name="truck" />Shipping information</Link>
          <Link to="/return-policy"><Icon name="return" />Returns &amp; exchanges</Link>
          <Link to="/contact-us"><Icon name="headset" />Need assistance?</Link>
        </div>
      </section>
      <aside className="cart-summary" aria-label="Order summary">
        <h2>Order summary.</h2>
        <div className="cart-money"><span>Subtotal ({count} {count === 1 ? 'item' : 'items'})</span><strong>{money(subtotal,currency)}</strong></div>
        {discount > 0 && <div className="cart-money"><span>Discount</span><strong>−{money(discount,currency)}</strong></div>}
        <div className="cart-money"><span>Delivery</span>{preview || (estimate?.currency === 'EUR') ? <strong>{shipping === 0 ? 'FREE' : money(shipping,currency)}</strong> : <small>Calculated at checkout</small>}</div>
        {tax > 0 && <div className="cart-money"><span>Tax</span><strong>{money(tax,currency)}</strong></div>}
        <div className="cart-summary-total"><span>Estimated total</span><strong>{money(total,currency)}</strong></div>
        <p className="cart-fine">{preview ? 'Inclusive of all taxes.' : 'Delivery is confirmed at checkout.'}</p>
        <button className="btn primary" type="button" onClick={checkout} disabled={pending !== null}>Proceed to checkout <Icon name="arrow" /></button>
        <form className="cart-extra" onSubmit={checkDelivery}>
          <button className="btn ghost" type="submit">Check delivery to the UAE</button>
          {delivery && <p className="cart-fine" role="status">{delivery}</p>}
          {estimate && <p className="cart-fine" role="status">Estimated shipping: {estimate.shipping === 0 ? 'FREE' : money(estimate.shipping, estimate.currency)}{estimate.carrier?.name && <> · {estimate.carrier.name}</>}</p>}
        </form>
        <form className="cart-extra" onSubmit={apply}>
          <label htmlFor="cart-coupon">Discount code</label>
          <input id="cart-coupon" type="text" autoComplete="off" placeholder="Enter code" value={code} onChange={e => setCode(e.target.value)} />
          <button className="btn ghost" type="submit" disabled={pending !== null}>Apply</button>
          {preview && sampleDiscount > 0 && <button className="cart-undo" type="button" onClick={() => setSampleDiscount(0)}>Remove sample discount ×</button>}
          {!preview && state.appliedCoupons?.map(c => <button className="cart-undo" key={c.code} type="button" onClick={() => dispatch(removeCoupon(c.code))}>{c.code} · Remove ×</button>)}
        </form>
      </aside>
    </div>}
  </PbdPage>;
}
