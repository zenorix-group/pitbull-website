import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getImageUrl } from '../../../Common/functions';
import { URL } from '../../../Common/api';
import { checkoutExample, money } from './checkout-reference';
import { previewCheckoutOrder } from '../others/preview-products';
import { readPreviewCart, readPreviewCartDiscount, previewCartOrder } from '../../../Common/preview-cart';
import PbdPage from '@/components/pbd/PbdPage';
import Icon from '@/components/pbd/PbdIcon';
import '../ck-v2.css';
import '../oc-v2.css';

// Order lines. `variant` picks the checkout ("ck") or confirmation ("oc") markup from the design reference.
export function OrderItems({ items = [], currency = 'EUR', variant = 'ck' }) {
  const wrap = variant === 'oc' ? 'oc-items' : 'ck-summary-items';
  return <div className={wrap}>{items.map((item, index) => {
    const p = item.product || {}; const src = p.imageURL || p.image;
    const attrs = Object.entries(item.attributes || {}).map(([k, v]) => `${k}: ${v}`).join(' · ');
    return <article className={variant === 'oc' ? 'oc-item' : 'ck-item'} key={item._id || index}>
      <span className={variant === 'oc' ? 'oc-photo' : 'ck-photo'}>{src && <img src={src.startsWith('/') ? src : getImageUrl(src, URL)} alt={p.name || 'Product'} width="68" height="68" />}</span>
      <div><h3>{p.name || 'Product'}</h3><p>{[attrs, `Qty ${item.quantity}`].filter(Boolean).join(' · ')}</p>{(p.sku || p.code) && <p>SKU: {p.sku || p.code}</p>}</div>
      <div className={variant === 'oc' ? 'oc-item-price' : 'ck-item-price'}>{money(Number(p.price) * item.quantity, currency)}</div>
    </article>;
  })}</div>;
}

export function OrderTotals({ subtotal, shipping, tax, discount = 0, total, currency = 'EUR', taxIncluded = false, variant = 'ck' }) {
  const row = variant === 'oc' ? 'oc-money' : 'ck-money';
  return <>
    <div className={row}><span>Subtotal</span><strong>{money(subtotal, currency)}</strong></div>
    {discount > 0 && <div className={row}><span>Discount</span><strong>−{money(discount, currency)}</strong></div>}
    <div className={row}><span>Delivery</span><strong>{shipping === 0 ? 'FREE' : money(shipping, currency)}</strong></div>
    <div className={row}><span>Tax</span><strong>{taxIncluded ? `Included (${money(tax, currency)})` : money(tax, currency)}</strong></div>
    <div className={variant === 'oc' ? 'oc-total' : 'ck-total'}><span>Total</span><strong>{money(total, currency)}</strong></div>
  </>;
}

// Layout and classes follow the design reference pages/checkout.html. Behaviour is unchanged.
export default function CheckoutDesign(props) {
  const { preview, cart, quote, quoteError, quoteLoading, retryQuote, markets = [], market, marketError, retryMarkets,
    loading, error, orderPlacedLoading, setGuestAddress, additionalNotes, setAdditionalNotes, placeOrder, appliedCoupons = [],
    changeLocalCoupon, reminder } = props;
  const navigate = useNavigate();
  const [fields, setFields] = useState({ firstName: '', lastName: '', address: '', address2: '', city: '', regionState: '', pinCode: '', country: '', phoneNumber: '', email: '' });
  const [coupon, setCoupon] = useState(''), [couponBusy, setCouponBusy] = useState(false);
  const [touched, setTouched] = useState({}), [submitted, setSubmitted] = useState(false), [terms, setTerms] = useState(false);
  const [params] = useSearchParams();
  const location = useLocation();
  const selectedPreview = params.get('cart') === '1' ? location.state?.previewOrder || previewCartOrder(readPreviewCart() || [],readPreviewCartDiscount() || 0) : previewCheckoutOrder(params);
  const sample = selectedPreview || checkoutExample;
  const items = preview ? sample.items : quote?.items || cart || [];
  const currency = preview ? 'EUR' : quote?.currency || 'EUR';
  const setField = (key, value) => { const next = { ...fields, [key]: value }; setFields(next); setGuestAddress({ ...next, address: [next.address, next.address2].filter(Boolean).join(', ') }); };
  const autocomplete = { firstName: 'given-name', lastName: 'family-name', address: 'address-line1', address2: 'address-line2', city: 'address-level2', regionState: 'address-level1', pinCode: 'postal-code', country: 'country-name', phoneNumber: 'tel', email: 'email' };
  // With a single delivery country there is nothing to choose, so it is selected already.
  useEffect(() => { if (!preview && markets.length === 1 && !fields.country) setField('country', markets[0].country); }, [preview, markets, fields.country]);
  // Every required field is checked here, so each problem is shown in red next to its field.
  const postalNeeded = preview || Boolean(market?.postalRequired);
  const errors = {};
  const need = (name, message) => { if (!String(fields[name]).trim()) errors[name] = message; };
  need('email', 'Enter your email address.');
  if (!errors.email && !/^\S+@\S+\.\S+$/.test(fields.email.trim())) errors.email = 'Enter a valid email address, like name@example.com.';
  need('phoneNumber', 'Enter your phone number.');
  if (!errors.phoneNumber && fields.phoneNumber.replace(/\D/g, '').length < 6) errors.phoneNumber = 'Enter a valid phone number.';
  need('firstName', 'Enter your first name.');
  need('lastName', 'Enter your last name.');
  need('address', 'Enter your street address.');
  need('city', 'Enter your city.');
  if (preview) need('country', 'Enter your country.'); else if (!fields.country) errors.country = 'Select your delivery country.';
  if (postalNeeded) need('pinCode', 'Enter your postal code.');
  if (preview) need('regionState', 'Enter your state or region.');
  if (!terms) errors.terms = 'Please accept the terms and conditions to place your order.';
  const shown = name => submitted && errors[name]; // Fields stay neutral until Place order is pressed; then only the ones still missing turn red.
  const touch = name => setTouched(current => ({ ...current, [name]: true }));
  const field = (name, label, placeholder, type = 'text', optional = false, wide = false) => <label className={`ck-field${wide ? ' wide' : ''}${shown(name) ? ' has-error' : ''}`}>
    <span>{label}{optional ? <> <span className="optional">(optional)</span></> : ' *'}</span>
    <input name={name} type={type} placeholder={placeholder} value={fields[name]} onChange={e => setField(name, e.target.value)} onBlur={() => touch(name)} autoComplete={autocomplete[name]} maxLength={120} aria-invalid={shown(name) ? 'true' : undefined} aria-describedby={shown(name) ? `err-${name}` : undefined} />
    {shown(name) && <small className="ck-error" id={`err-${name}`} role="alert">{errors[name]}</small>}
  </label>;
  const apply = async () => {
    if (preview) return toast('Discounts are unavailable in the design preview.');
    if (!coupon.trim()) return toast.error('Enter a discount code.');
    setCouponBusy(true);
    try {
      await changeLocalCoupon(coupon);
      setCoupon('');
    } catch (error) {
      toast.error(error.response?.data?.error || error.message || 'Unable to apply this code.');
    } finally {
      setCouponBusy(false);
    }
  };
  const remove = async () => { await changeLocalCoupon(''); };
  const submit = e => {
    e.preventDefault();
    if (!items.length) return;
    setSubmitted(true);
    if (Object.keys(errors).length) {
      toast.error('Please fix the highlighted fields.');
      setTimeout(() => { const bad = document.querySelector('.ck-layout [aria-invalid="true"]'); bad?.scrollIntoView({ block: 'center', behavior: 'smooth' }); bad?.focus({ preventScroll: true }); }, 50);
      return;
    }
    if (!preview && !quote) { toast.error(quoteError || 'Your order total is still being calculated. Please wait a moment and try again.'); return; }
    if (preview) {
      navigate(`/order-confirmation?${params.toString()}`, { state: { previewOrder: { ...sample, address: fields.address ? { ...fields, address: [fields.address, fields.address2].filter(Boolean).join(', ') } : sample.address, email: fields.email || sample.email } } });
    } else {
      placeOrder({ deliveryAddress: { ...fields, address: [fields.address, fields.address2].filter(Boolean).join(', ') } });
    }
  };
  return <PbdPage base="checkout-page">
    <nav className="ck-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/collections">Shop</Link><span>/</span><Link to="/cart">Shopping Cart</Link><span>/</span><span aria-current="page">Checkout</span></nav>
    <div className="ck-heading"><div><div className="eyebrow">YOUR ORDER</div><h1>Checkout<span>.</span></h1><p>Enter your details and review your order.</p></div><Link to="/cart" className="ck-link ck-back"><Icon name="arrow" />Back to cart</Link></div>
    <nav className="ck-progress" aria-label="Checkout progress"><Link to="/cart">Shopping Cart</Link><Icon name="chevron" /><strong aria-current="step">Checkout</strong><Icon name="chevron" /><span>Order confirmation</span></nav>
    {preview && <p className="ck-demo">Design preview · Sample products and totals. No order will be created. <Link to="/checkout">Exit preview</Link></p>}
    {!loading && !items.length ? <div className="ck-empty">
      <h2>Your cart is empty.</h2><p>{error ? 'Your cart could not be loaded. Please try again.' : 'Add products before checking out.'}</p>
      <Link to="/collections" className="btn primary">Explore products <Icon name="arrow" /></Link>
    </div> : <form className="ck-layout" noValidate onSubmit={submit}>
      <div className="ck-fields">
        <section className="ck-section" aria-labelledby="ck-contact-title">
          <div className="ck-section-head"><span className="ck-num">01</span><h2 id="ck-contact-title">Contact details.</h2></div>
          <p className="ck-caption">Guest checkout — no account required.</p>
          <div className="ck-grid">
            {field('email', 'Email address', 'name@example.com', 'email')}
            {field('phoneNumber', 'Phone number', preview ? '+39' : 'Phone number', 'tel')}
          </div>
          {!preview && reminder?.enabled && <div>
        <label className="ck-check">
              <input type="checkbox" checked={reminder.consent} disabled={orderPlacedLoading} onChange={event => reminder.toggle(event.target.checked)} />
              <span>Email me one reminder if I leave this cart.</span>
            </label>
            {reminder.feedback && <p className="ck-note" role="status">{reminder.feedback}</p>}
          </div>}
        </section>
        <section className="ck-section" aria-labelledby="ck-delivery-title">
          <div className="ck-section-head"><span className="ck-num">02</span><h2 id="ck-delivery-title">Delivery address.</h2></div>
          <div className="ck-grid">
            {field('firstName', 'First name', 'First name')}
            {field('lastName', 'Last name', 'Last name')}
            {field('address', 'Address line 1', 'Street address, P.O. box, company name, c/o', 'text', false, true)}
            {field('address2', 'Address line 2', 'Apartment, suite, unit, building, floor, etc.', 'text', true, true)}
            {field('city', 'City', 'City')}
            {field('pinCode', 'Postal code', 'Postal code', 'text', !preview && !market?.postalRequired)}
            {preview ? field('country', 'Country / region', 'Country') : <label className={`ck-field${shown('country') ? ' has-error' : ''}`}>
              <span>Delivery country *</span>
              <select name="country" value={fields.country} onChange={event => setField('country', event.target.value)} onBlur={() => touch('country')} disabled={!markets.length} autoComplete="country" aria-invalid={shown('country') ? 'true' : undefined}>
                <option value="">{markets.length ? 'Select a country' : 'Loading countries…'}</option>
                {markets.map(item => <option key={item.country} value={item.country}>{item.name} · {item.currency}</option>)}
              </select>
              {shown('country') && <small className="ck-error" role="alert">{errors.country}</small>}
            </label>}
            {field('regionState', 'State / region', 'State or region', 'text', !preview)}
          </div>
          {marketError && <p className="ck-note" role="alert">{marketError} <button type="button" className="ck-link" onClick={retryMarkets}>Retry</button></p>}
          <label className="ck-field wide ck-method"><span>Delivery instructions <span className="optional">(optional)</span></span>
            <textarea name="deliveryInstructions" placeholder="Gate code, specific drop-off location, etc." value={additionalNotes} onChange={e => setAdditionalNotes(e.target.value)} />
          </label>
        </section>
        <section className="ck-section" aria-labelledby="ck-payment-title">
          <div className="ck-section-head"><span className="ck-num">03</span><h2 id="ck-payment-title">Payment.</h2></div>
          <div className="ck-option"><Icon name="shield" /><div><strong>Pay on delivery</strong><small>No online payment — you pay when your order is delivered.</small></div></div>
        </section>
      </div>
      <aside className="ck-summary" aria-label="Order summary">
        <div className="ck-summary-head"><h2>Order summary.</h2><Link to="/cart" className="ck-link">Edit cart <Icon name="arrow" /></Link></div>
        {loading && !preview ? <p className="ck-note" role="status">Loading your cart…</p> : <OrderItems items={items} currency={currency} />}
        <div className="ck-coupon">
          <label htmlFor="ck-discount">Discount code</label>
          <div><input id="ck-discount" placeholder="Enter code" value={coupon} onChange={e => setCoupon(e.target.value)} /><button className="btn ghost" type="button" disabled={couponBusy} onClick={apply}>{couponBusy ? 'Applying…' : 'Apply'}</button></div>
        </div>
        {!preview && appliedCoupons.map(c => <button className="ck-link" type="button" key={c.code} onClick={() => remove(c.code)}>{c.code} · Remove ×</button>)}
        {preview && <OrderTotals {...sample} total={sample.totalPrice} />}
        {!preview && quote && <OrderTotals {...quote} />}
        {!preview && quote?.carrier && <p className="ck-note">Delivery by {quote.carrier.name}{quote.carrier.estimatedDays ? ` · Estimated ${quote.carrier.estimatedDays} day(s)` : ''}</p>}
        {!preview && !quote && items.length > 0 && <p className="ck-note" role={quoteError ? 'alert' : 'status'}>
          {quoteError || (quoteLoading ? 'Calculating your order total…' : 'Enter your delivery country and postal code to see the total.')}
          {quoteError && <button type="button" className="ck-link" onClick={retryQuote}> Retry</button>}
        </p>}
        <label className={`ck-check${submitted && errors.terms ? ' has-error' : ''}`}><input type="checkbox" checked={terms} onChange={event => setTerms(event.target.checked)} aria-invalid={submitted && errors.terms ? 'true' : undefined} /><span>I acknowledge the <Link to="/terms-conditions" target="_blank" rel="noopener">terms and conditions</Link> and <Link to="/return-policy" target="_blank" rel="noopener">shipping and returns</Link>. *</span></label>
        {submitted && errors.terms && <small className="ck-error" role="alert">{errors.terms}</small>}
        <p className="ck-note">No online payment — you pay when your order is delivered.</p>
        {submitted && Object.keys(errors).length > 0 && <p className="ck-error ck-form-error" role="alert">Some required details are missing. Please check the fields marked in red.</p>}
        <button className="btn primary" type="submit" disabled={orderPlacedLoading || !items.length || (!preview && loading)}>{orderPlacedLoading ? 'Placing your order…' : 'Place order'} <Icon name="arrow" /></button>
            <Link className="ck-help" to="/contact-us"><Icon name="headset" />Need assistance? Contact us.</Link>
      </aside>
    </form>}
  </PbdPage>;
}
