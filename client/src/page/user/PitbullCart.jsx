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
import './pitbull-cart.css';

export default function PitbullCart() {
  const [params] = useSearchParams(); const preview = import.meta.env.DEV && params.get('preview') === '1';
  const dispatch = useDispatch(), navigate = useNavigate();
  const { user } = useSelector(s => s.user);
  const state = useSelector(s => s.cart);
  const previousPayment = usePendingGuestPayment(!preview && !user);
  const [samples, setSamples] = useState(() => readPreviewCart() ?? cartReferenceItems);
  const [pending, setPending] = useState(null), [pin, setPin] = useState(''), [delivery, setDelivery] = useState(''), [code, setCode] = useState('');
  const [deliveryQuote, setDeliveryQuote] = useState(null);
  const [sampleDiscount, setSampleDiscount] = useState(() => readPreviewCartDiscount() ?? (preview && !readPreviewCart() ? 50 : 0));
  useEffect(() => { if (preview) writePreviewCartDiscount(sampleDiscount); }, [preview,sampleDiscount]);
  useEffect(() => { window.scrollTo(0,0); if (preview) { if (readPreviewCart() === null) writePreviewCart(samples); } else dispatch(getCart()); }, [preview, dispatch]);
  const items = preview ? samples : state.cart || [];
  const count = items.reduce((sum,item) => sum + Number(item.quantity || 0), 0);
  const subtotal = cartSubtotal(items), currency = preview ? 'EUR' : 'INR';
  const discount = preview ? Math.min(subtotal,sampleDiscount) : state.couponType === 'percentage' ? subtotal * Number(state.discount || 0) / 100 : Number(state.discount || 0);
  const quoteItems = items.map(item => ({ productId: item.product?._id || item.product, quantity: item.quantity, attributes: item.attributes || {} }));
  const deliveryKey = JSON.stringify([pin.trim(), quoteItems, state.appliedCoupons?.map(coupon => coupon.code)]);
  const estimate = deliveryQuote?.key === deliveryKey ? deliveryQuote.quote : null;
  const shipping = estimate?.currency === 'INR' ? estimate.shipping : 0;
  const tax = estimate?.currency === 'INR' && !estimate.taxIncluded ? estimate.tax : 0;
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
    if (!/^[1-9]\d{5}$/.test(pin.trim())) return setDelivery('Enter a valid six-digit Indian PIN code.');
    if (preview) return setDelivery('Design preview: delivery availability is confirmed at checkout.');
    setDelivery('Checking delivery…');
    try {
      const { data } = await axios.post(`${URL}/${user ? 'user' : 'public'}/checkout/quote`, {
        country: 'IN', postalCode: pin.trim(), items: quoteItems,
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
    if (!user) return toast.error('Please sign in to apply a coupon.');
    setPending('coupon'); try { await dispatch(applyCoupon(code.trim())).unwrap(); setCode(''); } catch (error) { toast.error(typeof error === 'string' ? error : 'Could not apply this coupon.'); } finally { setPending(null); }
  };
  const checkout = () => {
    if (!items.length) return;
    if (preview) navigate('/checkout?preview=1&cart=1',{state:{previewOrder:previewCartOrder(samples,discount)}});
    else navigate('/checkout');
  };
  return <main className="pc-page">
    <nav className="pc-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><span>Cart</span></nav>
    <PendingPaymentBanner {...previousPayment} />
    {preview && <p className="pc-preview">Design preview · Sample cart only. No real order or payment will be created. <Link to="/cart">View actual cart</Link><button type="button" onClick={() => {persistSamples(cartReferenceItems);setSampleDiscount(50);}}>Reset sample cart</button></p>}
    <header className="pc-heading"><span>Your selection</span><h1>Your cart</h1><p>Review your safety footwear before checkout.</p><span className="pc-item-count"><i/>{count} {count === 1 ? 'item' : 'items'}</span></header>
    {!preview && state.loading ? <div className="pc-empty" role="status">Loading your cart…</div> : !preview && state.error && !items.length ? <div className="pc-empty" role="alert"><h2>Your cart could not be loaded</h2><p>{state.error}</p><button onClick={() => dispatch(getCart())}>Retry</button></div> : !items.length ? <div className="pc-empty"><ShoppingBag size={48}/><h2>Your cart is empty</h2><p>Explore the collection and add your favourite safety footwear.</p><Link className="pc-primary" to="/collections">Continue shopping <ArrowRight size={18}/></Link>{import.meta.env.DEV && <Link to="/cart?preview=1">View cart design preview</Link>}</div> : <div className="pc-layout">
      <section className="pc-items" aria-label="Cart items">{items.map((item,index) => {
        const p = item.product || {}, source = p.imageURL || p.image, image = source?.startsWith('/') ? source : source ? getImageUrl(source,URL) : null;
        const href = `/product/${p._id}`; const unavailable = !preview && (p.stockQuantity !== undefined && Number(p.stockQuantity) < item.quantity);
        return <article className="pc-item" key={item._id || `${p._id}-${index}`}><span className="pc-tricolour" aria-hidden="true"/><Link className="pc-art" to={href}>{image ? <img src={image} alt={p.name || 'Product'}/> : <ShoppingBag aria-label="Image unavailable"/>}</Link><div className="pc-item-main"><span className="pc-code">{p.code || (preview ? `PB-${String(index+1).padStart(2,'0')}` : '')}</span><h2><Link to={href}>{p.name || 'Product unavailable'}</Link></h2>{item.badges?.length > 0 && <div className="pc-badges">{item.badges.map(b => <span key={b}>{b}</span>)}</div>}<p className="pc-attributes">{Object.entries(item.attributes || {}).map(([k,v]) => `${k}: ${v}`).join('  |  ')}</p></div><div className="pc-item-price"><strong>{money(Number(p.price)*item.quantity,currency)}</strong><span className={unavailable ? 'is-unavailable' : ''}><CheckCircle2 size={13}/>{unavailable ? 'Check availability' : preview ? 'In Stock' : p.stockQuantity === undefined ? 'Availability at checkout' : 'In Stock'}</span></div><div className="pc-row-controls"><div className="pc-quantity"><button aria-label={`Decrease ${p.name} quantity`} onClick={() => change(index,-1)} disabled={item.quantity <= 1 || pending !== null}><Minus size={16}/></button><output aria-label={`${p.name} quantity`}>{item.quantity}</output><button aria-label={`Increase ${p.name} quantity`} onClick={() => change(index,1)} disabled={pending !== null || (preview && item.quantity >= 99)}><Plus size={16}/></button></div><div className="pc-item-actions"><button onClick={() => move(index)} disabled={pending !== null}><Heart size={15}/>Move to Wishlist</button><button className="pc-remove" onClick={() => change(index,0,true)} disabled={pending !== null}><Trash2 size={14}/>Remove</button></div></div></article>;
      })}</section>
      <aside className="pc-sidebar"><section className="pc-summary"><h2>Order Summary</h2><dl><div><dt>Subtotal ({count} {count === 1 ? 'item' : 'items'})</dt><dd>{money(subtotal,currency)}</dd></div>{discount > 0 && <div className="pc-discount-line"><dt>Discount</dt><dd>−{money(discount,currency)}</dd></div>}<div><dt>Shipping</dt><dd className={shipping === 0 ? 'pc-free' : ''}>{preview ? 'FREE' : estimate?.currency === 'INR' ? shipping === 0 ? 'FREE' : money(shipping,currency) : 'At checkout'}</dd></div>{tax > 0 && <div><dt>Tax</dt><dd>{money(tax,currency)}</dd></div>}</dl><div className="pc-total"><span>Total</span><div><strong>{money(total,currency)}</strong><small>{preview ? 'Inclusive of all taxes' : 'Shipping confirmed at checkout'}</small></div></div><button className="pc-primary" onClick={checkout} disabled={pending !== null}>Proceed to checkout <ArrowRight size={20}/></button><Link className="pc-secondary" to="/collections">Continue shopping</Link><div className="pc-assurances"><span><LockKeyhole/>Secure<br/>payment</span><span><BadgeCheck/>{preview ? '1 year' : 'Product'}<br/>{preview ? 'warranty' : 'support'}</span><Link to="/return-policy"><ArrowLeftRight/> {preview ? 'Easy' : 'View'}<br/>returns</Link></div></section>
      <form className="pc-extra" onSubmit={checkDelivery}><h3><Truck/>Check Delivery</h3><div><input aria-label="Delivery PIN code" placeholder="Enter PIN Code" value={pin} onChange={e => {setPin(e.target.value);setDelivery('');}} inputMode="numeric" maxLength={6}/><button type="submit">Check</button></div>{delivery && <p role="status">{delivery}</p>}{estimate && <p role="status">Estimated shipping: {estimate.shipping === 0 ? "FREE" : money(estimate.shipping, estimate.currency)}{estimate.carrier?.name && <> · {estimate.carrier.name}</>}</p>}</form>
      <form className="pc-extra" onSubmit={apply}><h3><Tag/>Have a Coupon?</h3><div><input aria-label="Coupon code" placeholder="Enter Code" value={code} onChange={e => setCode(e.target.value)}/><button type="submit" disabled={pending !== null}>Apply</button></div>{preview && sampleDiscount > 0 && <button className="pc-remove-coupon" type="button" onClick={() => setSampleDiscount(0)}>Remove sample discount ×</button>}{!preview && state.appliedCoupons?.map(c => <button className="pc-remove-coupon" key={c.code} type="button" onClick={() => dispatch(removeCoupon(c.code))}>{c.code} · Remove ×</button>)}</form></aside>
    </div>}
  </main>;
}
