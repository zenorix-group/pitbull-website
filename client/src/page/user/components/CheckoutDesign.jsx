import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { Truck, AlignLeft, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { getImageUrl } from '../../../Common/functions';
import { URL } from '../../../Common/api';
import { checkoutExample, money } from './checkout-reference';
import { previewCheckoutOrder } from '../others/preview-products';
import { readPreviewCart, readPreviewCartDiscount, previewCartOrder } from '../../../Common/preview-cart';
import './checkout-design.css';

export function OrderItems({ items = [], currency = 'AED', detailed = false }) {
  return <div className={`co-items ${detailed ? 'co-items-detailed' : ''}`}>{items.map((item, index) => {
    const p = item.product || {}; const src = p.imageURL || p.image;
    return <article className="co-item" key={item._id || index}>
      {src && <img src={src.startsWith('/') ? src : getImageUrl(src, URL)} alt={p.name || 'Product'} />}
      <div><h3>{p.name || 'Product'}</h3><p>{Object.entries(item.attributes || {}).map(([k,v]) => `${k}: ${v}`).join(' | ')}{!detailed && ' | '} {!detailed && `Qty: ${item.quantity}`}</p>{detailed && <p>Qty: {item.quantity}</p>}</div>
      <strong>{money(Number(p.price) * item.quantity, currency)}</strong>
    </article>;
  })}</div>;
}

export function OrderTotals({ subtotal, shipping, tax, discount = 0, total, currency = 'AED', taxIncluded = false }) {
  return <div className="co-totals"><dl><div><dt>Subtotal</dt><dd>{money(subtotal, currency)}</dd></div><div><dt>Shipping</dt><dd>{shipping === 0 ? 'FREE' : money(shipping, currency)}</dd></div><div><dt>Tax</dt><dd>{taxIncluded ? `Included (${money(tax, currency)})` : money(tax, currency)}</dd></div>{discount > 0 && <div><dt>Discount</dt><dd>−{money(discount, currency)}</dd></div>}</dl><div className="co-total"><span>Total</span><strong>{money(total, currency)}</strong></div></div>;
}

export default function CheckoutDesign(props) {
  const { preview, cart, quote, quoteError, quoteLoading, retryQuote, markets = [], market, marketError, retryMarkets,
    loading, error, orderPlacedLoading, setGuestAddress, additionalNotes, setAdditionalNotes, placeOrder, appliedCoupons = [],
    changeLocalCoupon, reminder } = props;
  const navigate = useNavigate();
  const [fields, setFields] = useState({ firstName: '', lastName: '', address: '', address2: '', city: '', regionState: '', pinCode: '', country: '', phoneNumber: '', email: '' });
  const [coupon, setCoupon] = useState(''), [couponBusy, setCouponBusy] = useState(false);
  const [params] = useSearchParams();
  const location = useLocation();
  const selectedPreview = params.get('cart') === '1' ? location.state?.previewOrder || previewCartOrder(readPreviewCart() || [],readPreviewCartDiscount() || 0) : previewCheckoutOrder(params);
  const sample = selectedPreview || checkoutExample;
  const items = preview ? sample.items : quote?.items || cart || [];
  const currency = preview ? 'EUR' : quote?.currency || 'AED';
  const setField = (key, value) => { const next = { ...fields, [key]: value }; setFields(next); setGuestAddress({ ...next, address: [next.address, next.address2].filter(Boolean).join(', ') }); };
  const field = (name, label, placeholder, type = 'text', optional = false) => <label className={`co-field co-field-${name}`}><span>{label}</span><input name={name} type={type} placeholder={placeholder} value={fields[name]} onChange={e => setField(name, e.target.value)} required={!optional} autoComplete={({firstName:'given-name',lastName:'family-name',address:'address-line1',address2:'address-line2',city:'address-level2',regionState:'address-level1',pinCode:'postal-code',country:'country-name',phoneNumber:'tel',email:'email'})[name]} /></label>;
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
  return <main className="co-page">
    {preview && <div className="co-preview">Design preview · Sample products and totals. No order will be created. <Link to="/checkout">Exit preview</Link></div>}
    <form className="co-layout" noValidate={preview} onSubmit={e => { e.preventDefault(); if (!items.length) return; if (preview) { navigate(`/order-confirmation?${params.toString()}`, { state: { previewOrder: { ...sample, address: fields.address ? { ...fields, address: [fields.address, fields.address2].filter(Boolean).join(', ') } : sample.address, email: fields.email || sample.email } } }); } else { placeOrder({ deliveryAddress: {...fields, address: [fields.address, fields.address2].filter(Boolean).join(', ')} }); } }}>
      <div className="co-sections">
        <section className="co-panel"><h1><Truck />1. Delivery Address</h1>
          <div className="co-fields">
            {field('firstName','First name','Enter first name')}{field('lastName','Last name','Enter last name')}
            {field('address','Address line 1','Street address, P.O. box, company name, c/o')}{field('address2','Address line 2 (optional)','Apartment, suite, unit, building, floor, etc.','text',true)}
            <div className="co-field-triple">{field('city','City','City')}{field('regionState','State / Region','State or region','text',!preview)}{field('pinCode','Postal code','Postal code','text',!preview && !market?.postalRequired)}</div>
            {field('phoneNumber','Phone',preview ? '+39' : 'Phone number','tel')}{field('email','Email','Email address for order updates','email')}
            {preview ? field('country','Country','Country') : <label className="co-field co-field-country">
              <span>Delivery country</span>
              <select name="country" value={fields.country} onChange={event => setField('country', event.target.value)} required disabled={!markets.length} autoComplete="country">
                <option value="">{markets.length ? 'Select a country' : 'Loading countries…'}</option>
                {markets.map(item => <option key={item.country} value={item.country}>{item.name} · {item.currency}</option>)}
              </select>
            </label>}
          </div>
          {marketError && <p role="alert">{marketError} <button type="button" onClick={retryMarkets}>Retry</button></p>}
          {!preview && reminder?.enabled && <div className="mt-4 space-y-2">
            <label className="co-checkbox">
              <input type="checkbox" checked={reminder.consent} disabled={orderPlacedLoading}
                onChange={event => reminder.toggle(event.target.checked)} />
              Email me one reminder if I leave this cart.
            </label>
            {reminder.feedback && <p role="status" className="text-sm">{reminder.feedback}</p>}
          </div>}
        </section>
        <section className="co-panel"><h2><AlignLeft />Delivery Instructions</h2><textarea name="deliveryInstructions" aria-label="Delivery instructions" placeholder="Gate code, specific drop-off location, etc..." value={additionalNotes} onChange={e => setAdditionalNotes(e.target.value)} /></section>
      </div>
      <aside className="co-panel co-summary"><h2>Order Summary</h2>
        {loading && !preview ? <p role="status">Loading your cart…</p> : items.length ? <OrderItems items={items} currency={currency} /> : <div className="co-empty"><p>{error ? 'Your cart could not be loaded. Please try again.' : 'Your cart is empty.'}</p><Link to="/collections">Explore products →</Link></div>}
        <div className="co-discount"><input aria-label="Discount code" placeholder="Discount code" value={coupon} onChange={e => setCoupon(e.target.value)} /><button type="button" disabled={couponBusy} onClick={apply}>{couponBusy ? 'Applying…' : 'Apply'}</button></div>
        {!preview && appliedCoupons.map(c => <button className="co-coupon" type="button" key={c.code} onClick={() => remove(c.code)}>{c.code} · Remove ×</button>)}
        {preview && <OrderTotals {...sample} total={sample.totalPrice} />}
        {!preview && quote && <OrderTotals {...quote} />}
        {!preview && quote?.carrier && <p className="mt-3 text-sm">
          Delivery by {quote.carrier.name}{quote.carrier.estimatedDays ? ` · Estimated ${quote.carrier.estimatedDays} day(s)` : ""}
        </p>}
        {!preview && !quote && items.length > 0 && <p role={quoteError ? 'alert' : 'status'}>
          {quoteError || (quoteLoading ? 'Calculating your order total…' : 'Enter your delivery country and postal code to see the total.')}
          {quoteError && <button type="button" onClick={retryQuote}> Retry</button>}
        </p>}
        <button className="co-primary" type="submit" disabled={orderPlacedLoading || !items.length || (!preview && (loading || !quote))}>{orderPlacedLoading ? 'Placing your order…' : 'Place order'}<ArrowRight /></button>
        <p className="co-terms">No online payment — you pay when your order is delivered.</p>
        <p className="co-terms">By placing your order, you agree to our <Link to="/return-policy">Terms &amp; Conditions</Link>.</p>
      </aside>
    </form>
  </main>;
}
