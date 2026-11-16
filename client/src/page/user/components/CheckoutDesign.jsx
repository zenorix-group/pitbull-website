import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { Truck, ReceiptText, CreditCard, AlignLeft, ArrowRight } from 'lucide-react';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { applyCoupon, removeCoupon } from '../../../redux/actions/user/cartActions';
import { getImageUrl } from '../../../Common/functions';
import { URL } from '../../../Common/api';
import { checkoutExample, money } from './checkout-reference';
import { previewCheckoutOrder } from '../others/preview-products';
import { readPreviewCart, readPreviewCartDiscount, previewCartOrder } from '../../../Common/preview-cart';
import './checkout-design.css';

export function OrderItems({ items = [], currency = 'INR', detailed = false }) {
  return <div className={`co-items ${detailed ? 'co-items-detailed' : ''}`}>{items.map((item, index) => {
    const p = item.product || {}; const src = p.imageURL || p.image;
    return <article className="co-item" key={item._id || index}>
      {src && <img src={src.startsWith('/') ? src : getImageUrl(src, URL)} alt={p.name || 'Product'} />}
      <div><h3>{p.name || 'Product'}</h3><p>{Object.entries(item.attributes || {}).map(([k,v]) => `${k}: ${v}`).join(' | ')}{!detailed && ' | '} {!detailed && `Qty: ${item.quantity}`}</p>{detailed && <p>Qty: {item.quantity}</p>}</div>
      <strong>{money(Number(p.price) * item.quantity, currency)}</strong>
    </article>;
  })}</div>;
}

export function OrderTotals({ subtotal, shipping, tax, discount = 0, total, currency = 'INR', taxIncluded = false }) {
  return <div className="co-totals"><dl><div><dt>Subtotal</dt><dd>{money(subtotal, currency)}</dd></div><div><dt>Shipping</dt><dd>{shipping === 0 ? 'FREE' : money(shipping, currency)}</dd></div><div><dt>{currency === 'EUR' ? 'VAT (22%)' : 'Tax'}</dt><dd>{taxIncluded ? 'Included' : money(tax, currency)}</dd></div>{discount > 0 && <div><dt>Discount</dt><dd>−{money(discount, currency)}</dd></div>}</dl><div className="co-total"><span>Total</span><strong>{money(total, currency)}</strong></div></div>;
}

export default function CheckoutDesign(props) {
  const { preview, user, addresses = [], cart, totalPrice, shipping, tax, offer, finalTotal, loading, error, orderPlacedLoading, setGuestAddress, additionalNotes, setAdditionalNotes, selectedPayment, handleSelectedPayment, placeOrder, appliedCoupons = [] } = props;
  const dispatch = useDispatch(); const navigate = useNavigate();
  const [fields, setFields] = useState({ firstName: '', lastName: '', address: '', address2: '', city: '', regionState: '', pinCode: '', country: '', phoneNumber: '', email: '' });
  const [sameBilling, setSameBilling] = useState(true), [billingType, setBillingType] = useState('individual'), [coupon, setCoupon] = useState(''), [couponBusy, setCouponBusy] = useState(false);
  const [params] = useSearchParams();
  const location = useLocation();
  const selectedPreview = params.get('cart') === '1' ? location.state?.previewOrder || previewCartOrder(readPreviewCart() || [],readPreviewCartDiscount() || 0) : previewCheckoutOrder(params);
  const sample = selectedPreview || checkoutExample; const items = preview ? sample.items : cart || []; const currency = preview ? 'EUR' : 'INR';
  const setField = (key, value) => { const next = { ...fields, [key]: value }; setFields(next); setGuestAddress({ ...next, address: [next.address, next.address2].filter(Boolean).join(', ') }); };
  const field = (name, label, placeholder, type = 'text', optional = false) => <label className={`co-field co-field-${name}`}><span>{label}</span><input name={name} type={type} placeholder={placeholder} value={fields[name]} onChange={e => setField(name, e.target.value)} required={!optional} autoComplete={({firstName:'given-name',lastName:'family-name',address:'address-line1',address2:'address-line2',city:'address-level2',regionState:'address-level1',pinCode:'postal-code',country:'country-name',phoneNumber:'tel',email:'email'})[name]} /></label>;
  const apply = async () => {
    if (preview) return toast('Discounts are unavailable in the design preview.');
    if (!user) return toast.error('Please sign in to apply a discount code.');
    if (!coupon.trim()) return toast.error('Enter a discount code.');
    setCouponBusy(true); try { await dispatch(applyCoupon(coupon.trim())).unwrap(); setCoupon(''); } catch (e) { toast.error(typeof e === 'string' ? e : 'Unable to apply this code.'); } finally { setCouponBusy(false); }
  };
  return <main className="co-page">
    {preview && <div className="co-preview">Design preview · Sample products and totals. No payment or order will be created. <Link to="/checkout">Exit preview</Link></div>}
    <form className="co-layout" noValidate={preview} onSubmit={e => { e.preventDefault(); if (!items.length) return; if (preview) { navigate(`/order-confirmation?${params.toString()}`, { state: { previewOrder: { ...sample, address: fields.address ? { ...fields, address: [fields.address, fields.address2].filter(Boolean).join(', ') } : sample.address, email: fields.email || sample.email } } }); } else { const data = new FormData(e.currentTarget); placeOrder({ deliveryAddress: {...fields, address: [fields.address, fields.address2].filter(Boolean).join(', ')}, billingType, sameBilling, billingAddress: data.get('billingAddress') || '', company: data.get('company') || '', vatId: data.get('vatId') || '', fiscalCode: data.get('fiscalCode') || '' }); } }}>
      <div className="co-sections">
        <section className="co-panel"><h1><Truck />1. Delivery Address</h1>
          {user && !preview && addresses.length > 0 && <label className="co-field co-address-picker"><span>Use a saved address</span><select defaultValue="" onChange={e => { const saved = addresses.find(a => a._id === e.target.value); if (saved) { const next = Object.fromEntries(Object.keys(fields).map(k => [k, saved[k] || ''])); setFields(next); setGuestAddress(next); } }}><option value="">Enter a delivery address</option>{addresses.map(a => <option key={a._id} value={a._id}>{a.firstName} · {a.address}, {a.city}</option>)}</select></label>}
          <div className="co-fields">
            {field('firstName','First name','Enter first name')}{field('lastName','Last name','Enter last name')}
            {field('address','Address line 1','Street address, P.O. box, company name, c/o')}{field('address2','Address line 2 (optional)','Apartment, suite, unit, building, floor, etc.','text',true)}
            <div className="co-field-triple">{field('city','City','City')}{field('regionState','Province','Province (e.g. MI)')}{field('pinCode','CAP / Postal code','Postal Code')}</div>
            {field('phoneNumber','Phone',preview ? '+39' : 'Phone number','tel')}{field('email','Email','Email address for order updates','email')}
            {field('country','Country','Country')}
          </div>
        </section>
        <section className="co-panel"><h2><ReceiptText />2. Billing Information</h2>
          <label className="co-checkbox"><input type="checkbox" checked={sameBilling} onChange={e => setSameBilling(e.target.checked)} />Billing address is same as delivery</label>
          {!sameBilling && <div className="co-billing-fields"><label className="co-field"><span>Billing address</span><input name="billingAddress" placeholder="Street address, city, postal code and country" required /></label></div>}
          <div className="co-billing-tabs">{['individual','business'].map(type => <label className={billingType === type ? 'is-selected' : ''} key={type}><input type="radio" name="billingType" value={type} checked={billingType === type} onChange={() => setBillingType(type)} />{type}</label>)}</div>
          {billingType === 'individual' ? <label className="co-field"><span>Codice fiscale (optional)</span><input name="fiscalCode" placeholder="16-character fiscal code" minLength={16} maxLength={16} /></label> : <div className="co-fields"><label className="co-field"><span>Company name</span><input name="company" placeholder="Registered company name" required /></label><label className="co-field"><span>VAT / Tax ID</span><input name="vatId" placeholder="Company tax identification" required /></label></div>}
        </section>
        <section className="co-panel"><h2><CreditCard />3. Payment</h2><label className="co-payment"><input type="radio" name="paymentMode" value="razorPay" checked={preview || selectedPayment === 'razorPay'} onChange={handleSelectedPayment} required /><span><strong>Razorpay Secure</strong><small>Credit Card, NetBanking, UPI</small></span><b>RAZORPAY</b></label></section>
        <section className="co-panel"><h2><AlignLeft />Delivery Instructions</h2><textarea name="deliveryInstructions" aria-label="Delivery instructions" placeholder="Gate code, specific drop-off location, etc..." value={additionalNotes} onChange={e => setAdditionalNotes(e.target.value)} /></section>
      </div>
      <aside className="co-panel co-summary"><h2>Order Summary</h2>
        {loading && !preview ? <p role="status">Loading your cart…</p> : items.length ? <OrderItems items={items} currency={currency} /> : <div className="co-empty"><p>{error ? 'Your cart could not be loaded. Please try again.' : 'Your cart is empty.'}</p><Link to="/collections">Explore products →</Link></div>}
        <div className="co-discount"><input aria-label="Discount code" placeholder="Discount code" value={coupon} onChange={e => setCoupon(e.target.value)} /><button type="button" disabled={couponBusy} onClick={apply}>{couponBusy ? 'Applying…' : 'Apply'}</button></div>
        {!preview && appliedCoupons.map(c => <button className="co-coupon" type="button" key={c.code} onClick={() => dispatch(removeCoupon(c.code))}>{c.code} · Remove ×</button>)}
        <OrderTotals subtotal={preview ? sample.subtotal : totalPrice} shipping={preview ? sample.shipping : shipping} tax={preview ? sample.tax : tax} discount={preview ? sample.discount || 0 : offer} total={preview ? sample.totalPrice : finalTotal} currency={currency} taxIncluded={preview && sample.taxIncluded} />
        <button className="co-primary" type="submit" disabled={orderPlacedLoading || !items.length || (!preview && loading)}>{orderPlacedLoading ? 'Opening secure payment…' : 'Place order'}<ArrowRight /></button>
        <p className="co-terms">By placing your order, you agree to our <Link to="/return-policy">Terms &amp; Conditions</Link>.</p>
      </aside>
    </form>
  </main>;
}
