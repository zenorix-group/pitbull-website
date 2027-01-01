import React, { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import PbdPage, { Crumb } from '@/components/pbd/PbdPage';
import Preloader from '@/components/Preloader';
import Icon from '@/components/pbd/PbdIcon';
import { URL } from '../../../Common/api';
import { config } from '../../../Common/configurations';
import { getImageUrl } from '../../../Common/functions';
import { orderStatusLabel } from '../../../Common/orderStatus';
import { loginUser, signUpUser, logout, editUserProfile } from '../../../redux/actions/userActions';
import './account-v2.css';

const PASSWORD_HINT = 'At least 8 characters, with uppercase, lowercase, a number and a symbol.';
const strongPassword = value => value.length >= 8 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^a-zA-Z0-9]/.test(value);
const readForm = form => Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, key.toLowerCase().includes('password') || key === 'confirm' ? value : value.trim()]));
const apiError = error => error?.response?.data?.error || 'Something went wrong. Please try again.';
const money = (value, currency = 'EUR') => new Intl.NumberFormat('en-IE', { style: 'currency', currency }).format(Number(value || 0));
const day = value => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function Field({ label, optional, ...input }) {
  return <label className="field">{label} {input.required ? <span className="req">*</span> : optional && '(optional)'}<input {...input} /></label>;
}

function Password({ label, name, autoComplete, hint }) {
  const [show, setShow] = useState(false);
  const id = `account-${name}`;
  return <div className="field-group">
    <label className="field" htmlFor={id}>{label} <span className="req">*</span></label>
    <div className="password">
      <input id={id} name={name} type={show ? 'text' : 'password'} autoComplete={autoComplete} required />
      <button type="button" className="reveal" aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(value => !value)}>{show ? 'Hide' : 'Show'}</button>
    </div>
    {hint && <p className="hint">{hint}</p>}
  </div>;
}

// A form that runs `action(values)` and shows its error or success message.
function ActionForm({ action, submit, className, children, extra }) {
  const [state, setState] = useState({ busy: false, error: '', done: '' });
  const onSubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    setState({ busy: true, error: '', done: '' });
    try {
      const done = await action(readForm(form), form);
      setState({ busy: false, error: '', done: done || '' });
    } catch (error) {
      setState({ busy: false, done: '', error: typeof error === 'string' ? error : error?.response ? apiError(error) : error?.message || apiError(error) });
    }
  };
  return <form className={className} onSubmit={onSubmit}>
    {children}
    {extra
      ? <div className="actions"><button className="btn primary" type="submit" disabled={state.busy}>{state.busy ? 'Please wait…' : submit}</button>{extra}</div>
      : <button className="btn primary submit" type="submit" disabled={state.busy}>{state.busy ? 'Please wait…' : submit}<Icon name="arrow" action /></button>}
    {state.error && <p className="err" role="alert">{state.error}</p>}
    {state.done && <p className="feedback" role="status">{state.done}</p>}
  </form>;
}

function SignedOut({ register, show }) {
  const dispatch = useDispatch();
  const signIn = values => dispatch(loginUser({ email: values.email, password: values.password })).unwrap().then(() => {});
  const signUp = async values => {
    if (!strongPassword(values.password)) throw new Error(PASSWORD_HINT);
    if (values.password !== values.confirm) throw new Error('Passwords do not match.');
    const data = new FormData();
    for (const name of ['firstName', 'lastName', 'email', 'password']) data.append(name, values[name]);
    await dispatch(signUpUser(data)).unwrap();
  };
  return <div className="auth-shell">
    <aside className="auth-art" aria-hidden="true">
      <img src="/images/home-v2/account-art.webp" alt="" />
      <div className="art-content"><h2>Built for the<br />workday.</h2><p>Engineered safety footwear for demanding environments.</p></div>
    </aside>
    <div className="auth-content">
      <nav className="auth-tabs" aria-label="Account access">
        <button type="button" className="auth-tab" aria-current={register ? undefined : 'page'} onClick={() => show('login')}>Sign in</button>
        <button type="button" className="auth-tab" aria-current={register ? 'page' : undefined} onClick={() => show('register')}>Create account</button>
      </nav>
      {register ? <section key="register">
        <h1>Create your account<span>.</span></h1><p className="intro">Save your details and keep track of your orders.</p>
        <ActionForm action={signUp} submit="Create account">
          <div className="field-grid"><Field label="First name" name="firstName" autoComplete="given-name" required /><Field label="Last name" name="lastName" autoComplete="family-name" required /></div>
          <Field label="Email address" name="email" type="email" autoComplete="email" required />
          <Password label="Password" name="password" autoComplete="new-password" hint={PASSWORD_HINT} />
          <Password label="Confirm password" name="confirm" autoComplete="new-password" />
          <p className="hint">See how your account information is handled in our <Link to="/privacy-cookies">Privacy Policy</Link>.</p>
          <label className="check"><input type="checkbox" required /><span>I agree to the <Link to="/terms-conditions">Terms &amp; Conditions</Link>. <span className="req">*</span></span></label>
        </ActionForm>
        <p className="auth-switch">Already registered? <button type="button" className="plain" onClick={() => show('login')}>Sign in</button></p>
      </section> : <section key="login">
        <h1>Welcome back<span>.</span></h1><p className="intro">Sign in to manage your orders and account.</p>
        <ActionForm action={signIn} submit="Sign in">
          <Field label="Email address" name="email" type="email" autoComplete="username" placeholder="you@example.com" required />
          <Password label="Password" name="password" autoComplete="current-password" />
          <div className="form-options"><Link className="plain" to="/forgot-password">Forgot password?</Link></div>
        </ActionForm>
        <p className="auth-switch">New to PITBULL? <button type="button" className="plain" onClick={() => show('register')}>Create an account</button></p>
      </section>}
      <div className="guest-strip"><Icon name="package-track" /><div><strong>Shopping as a guest?</strong><p>Find your order without creating an account.</p></div><Link className="plain" to="/track-order">Track order →</Link></div>
    </div>
  </div>;
}

// Loads one signed-in endpoint; `reload` fetches it again.
function useLoad(path) {
  const [state, setState] = useState({ data: null, error: '' });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    axios.get(`${URL}${path}`, config)
      .then(({ data }) => live && setState({ data, error: '' }))
      .catch(error => live && setState({ data: null, error: apiError(error) }));
    return () => { live = false; };
  }, [path, version]);
  return { ...state, reload: () => setVersion(value => value + 1) };
}

const Loading = ({ error }) => error ? <p className="err" role="alert">{error}</p> : <p className="intro">Loading…</p>;

function OrderRows({ orders, open }) {
  if (!orders.length) return <div className="empty-state"><h3>No orders yet.</h3><p>Explore the collection to find your next pair.</p><Link className="btn primary" to="/collections">Shop safety shoes →</Link></div>;
  return <div className="order-list">{orders.map(order => <div className="order-row" key={order._id}>
    <div><small>Order ID</small><strong>{order.publicId || order.orderId}</strong><small>{day(order.createdAt)}</small></div>
    <div><small>Status</small><strong className="status-pill">{orderStatusLabel(order.status)}</strong></div>
    <div><small>Total</small><strong>{money(order.totalPrice, order.currency)}</strong></div>
    <button type="button" className="plain" onClick={() => open('orders', order._id)}>View order →</button>
  </div>)}</div>;
}

function Orders({ open, recent }) {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad(`/user/orders?page=${page}&limit=${recent ? 1 : 10}`);
  if (!data) return <Loading error={error} />;
  const pages = Math.ceil(data.totalAvailableOrders / 10);
  return <>
    <OrderRows orders={data.orders} open={open} />
    {!recent && pages > 1 && <div className="form-options">
      <button type="button" className="plain" disabled={page === 1} onClick={() => setPage(page - 1)}>← Newer</button>
      <span className="hint">Page {page} of {pages}</span>
      <button type="button" className="plain" disabled={page === pages} onClick={() => setPage(page + 1)}>Older →</button>
    </div>}
  </>;
}

function OrderDetail({ id, open }) {
  const { data, error } = useLoad(`/user/order/${encodeURIComponent(id)}`);
  const order = data?.order;
  const address = order?.address;
  return <>
    <button type="button" className="plain back" onClick={() => open('orders')}>← All orders</button>
    {!order ? <Loading error={error} /> : <>
      <h2>Order ID {order.publicId || order.orderId}</h2><p className="intro">{day(order.createdAt)}</p>
      <div className="order-summary">
        <div><small>Order status</small><strong className="status-pill">{orderStatusLabel(order.status)}</strong></div>
        <div><small>Payment</small><strong>{order.paymentMode === 'cashOnDelivery' ? 'Cash on delivery' : order.paymentMode}</strong></div>
        <div><small>Payment status</small><strong>{data.paymentStatus === 'success' ? 'Paid' : data.paymentStatus || '—'}</strong></div>
      </div>
      <div className="dash-block"><h3>Items</h3>
        {order.products.map((item, index) => <div className="item-row" key={index}>
          {item.productId?.imageURL && <img src={getImageUrl(item.productId.imageURL, URL)} alt="" />}
          <div><strong>{item.productId?.name || 'Product'}</strong><p>Qty {item.quantity}</p></div>
          <strong>{money(item.totalPrice, order.currency)}</strong>
        </div>)}
        <dl className="totals">
          <div><dt>Subtotal</dt><dd>{money(order.subTotal, order.currency)}</dd></div>
          <div><dt>Shipping</dt><dd>{money(order.shipping, order.currency)}</dd></div>
          <div><dt>Total</dt><dd>{money(order.totalPrice, order.currency)}</dd></div>
        </dl>
      </div>
      {address && <div className="dash-block"><h3>Delivery address</h3><p>{[`${address.firstName || ''} ${address.lastName || ''}`.trim(), address.address, address.city, address.regionState, address.pinCode, address.country].filter(Boolean).join(', ')}</p></div>}
      <div className="quick-grid order-actions"><Link className="btn primary" to="/track-order">Track order →</Link><Link className="btn ghost" to="/return-policy">Returns &amp; refunds</Link></div>
    </>}
  </>;
}

const addressFields = [['firstName', 'First name', 'given-name', true], ['lastName', 'Last name', 'family-name', true], ['companyName', 'Company', 'organization'], ['address', 'Address', 'street-address', true], ['city', 'City', 'address-level2', true], ['pinCode', 'Postal code', 'postal-code', true], ['regionState', 'Province / region', 'address-level1'], ['country', 'Country / region', 'country-name', true], ['phoneNumber', 'Phone', 'tel']];

function Addresses() {
  const { data, error, reload } = useLoad('/user/address');
  const [editing, setEditing] = useState(null);
  const [failed, setFailed] = useState('');
  const save = async values => {
    if (editing._id) await axios.patch(`${URL}/user/address/${editing._id}`, values, config);
    else await axios.post(`${URL}/user/address`, values, config);
    setEditing(null); reload();
  };
  const remove = async id => {
    if (!window.confirm('Delete this address?')) return;
    try { await axios.delete(`${URL}/user/address/${id}`, config); setFailed(''); reload(); } catch (err) { setFailed(apiError(err)); }
  };
  if (editing) return <>
    <button type="button" className="plain back" onClick={() => setEditing(null)}>← Addresses</button>
    <h2>{editing._id ? 'Edit address' : 'Add address'}</h2><p className="intro">Fields marked * are required.</p>
    <ActionForm className="dash-form" action={save} submit="Save address" extra={<button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button>}>
      {addressFields.map(([name, label, autoComplete, required]) => <Field key={name} label={label} name={name} autoComplete={autoComplete} required={required} optional defaultValue={editing[name] || ''} />)}
    </ActionForm>
  </>;
  return <>
    <h2>Addresses</h2><p className="intro">Manage your saved delivery addresses.</p>
    {!data ? <Loading error={error} /> : <div className="address-grid">
      {data.addresses.map(item => <div className="dash-block" key={item._id}>
        <h3>{item.firstName} {item.lastName}</h3>
        <p className="hint">{[item.companyName, item.address, item.city, item.regionState, item.pinCode, item.country, item.phoneNumber].filter(Boolean).join(', ')}</p>
        <div className="form-options"><button type="button" className="plain" onClick={() => setEditing(item)}>Edit</button><button type="button" className="plain" onClick={() => remove(item._id)}>Delete</button></div>
      </div>)}
      <div className="dash-block"><h3>New address</h3><p className="hint">Save an address to your account.</p><button type="button" className="btn ghost" onClick={() => setEditing({})}>Add address →</button></div>
    </div>}
    {failed && <p className="err" role="alert">{failed}</p>}
  </>;
}

function Details({ user }) {
  const dispatch = useDispatch();
  const save = async values => {
    const data = new FormData();
    for (const [name, value] of Object.entries(values)) data.append(name, value);
    const saved = await dispatch(editUserProfile(data)).unwrap();
    dispatch({ type: 'user/updateUserOnOTPValidation', payload: saved });
    return 'Your details have been saved.';
  };
  return <>
    <h2>Account details</h2><p className="intro">Update your name and phone number.</p>
    <ActionForm className="dash-form" action={save} submit="Save changes">
      <div className="field-grid"><Field label="First name" name="firstName" autoComplete="given-name" defaultValue={user.firstName || ''} required /><Field label="Last name" name="lastName" autoComplete="family-name" defaultValue={user.lastName || ''} required /></div>
      <Field label="Phone" name="phoneNumber" type="tel" inputMode="numeric" pattern="[0-9]{8,15}" title="8–15 digits, numbers only" autoComplete="tel" defaultValue={user.phoneNumber || ''} optional />
      <label className="field">Email address<input type="email" value={user.email || ''} readOnly /></label>
      <p className="hint">To change your email address, <Link to="/contact-us">contact support</Link>.</p>
    </ActionForm>
  </>;
}

function Security() {
  const change = async (values, form) => {
    if (!strongPassword(values.password)) throw new Error(PASSWORD_HINT);
    if (values.password !== values.passwordAgain) throw new Error('Passwords do not match.');
    await axios.post(`${URL}/user/change-password`, values, config);
    form.reset();
    return 'Your password has been updated.';
  };
  return <>
    <h2>Password &amp; security</h2><p className="intro">Change your password.</p>
    <ActionForm className="dash-form" action={change} submit="Update password">
      <Password label="Current password" name="currentPassword" autoComplete="current-password" />
      <Password label="New password" name="password" autoComplete="new-password" hint={PASSWORD_HINT} />
      <Password label="Confirm new password" name="passwordAgain" autoComplete="new-password" />
    </ActionForm>
  </>;
}

const tabs = [['overview', 'Overview', 'grip'], ['orders', 'Orders', 'box'], ['addresses', 'Addresses', 'pin'], ['details', 'Account details', 'document'], ['security', 'Password & security', 'shield'], ['privacy', 'Privacy', 'message']];

function Dashboard({ user, tab, orderId, open }) {
  const dispatch = useDispatch();
  const current = tabs.some(([key]) => key === tab) ? tab : 'overview';
  return <div className="dashboard">
    <header className="dash-header">
      <div><span className="mini">MY ACCOUNT</span><h1>Hello, {user.firstName}<span>.</span></h1><p>Manage your orders, addresses and account details.</p></div>
      <button type="button" className="btn ghost" onClick={() => dispatch(logout())}>Sign out <Icon name="arrow" action /></button>
    </header>
    <div className="dash-layout">
      <nav className="account-nav" aria-label="My account sections">
        {tabs.map(([key, label, icon]) => <button type="button" key={key} aria-current={key === current ? 'page' : undefined} onClick={() => open(key)}><Icon name={icon} />{label}</button>)}
      </nav>
      <div className="dash-content">
        {current === 'overview' && <>
          <h2>Account overview</h2><p className="intro">Your orders and saved details, all in one place.</p>
          <div className="quick-grid">
            <button type="button" className="quick-card" onClick={() => open('orders')}><Icon name="box" /><strong>Orders</strong><span>View history &amp; track deliveries →</span></button>
            <button type="button" className="quick-card" onClick={() => open('addresses')}><Icon name="pin" /><strong>Addresses</strong><span>Delivery details →</span></button>
            <Link className="quick-card" to="/wishlist"><Icon name="heart" /><strong>Wishlist</strong><span>View your saved footwear →</span></Link>
          </div>
          <div className="dash-block"><div className="block-head"><h3>Recent order</h3><button type="button" className="plain" onClick={() => open('orders')}>View all orders →</button></div><Orders open={open} recent /></div>
        </>}
        {current === 'orders' && (orderId ? <OrderDetail key={orderId} id={orderId} open={open} /> : <><h2>Orders</h2><p className="intro">View order details, payment status and tracking.</p><Orders open={open} /></>)}
        {current === 'addresses' && <Addresses />}
        {current === 'details' && <Details user={user} />}
        {current === 'security' && <Security />}
        {current === 'privacy' && <>
          <h2>Privacy &amp; account requests</h2><p className="intro">Manage requests related to your personal information.</p>
          <div className="dash-block"><h3>Request a copy of your data</h3><p>Contact support to start a verified personal data request.</p><Link className="plain" to="/contact-us">Contact support →</Link></div>
          <div className="dash-block"><h3>Request account deletion</h3><p>Contact support to submit a deletion request. Certain records may need to be retained where required.</p><Link className="plain" to="/contact-us">Contact support →</Link></div>
          <Link className="plain" to="/privacy-cookies">View Privacy Policy →</Link>
        </>}
      </div>
    </div>
    <div className="account-help"><span>Need help with your account?</span><Link className="plain" to="/contact-us">Contact support →</Link></div>
  </div>;
}

export default function Account() {
  const { user, sessionChecked } = useSelector(state => state.user);
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  if (user && ['admin', 'superAdmin'].includes(user.role)) return <Navigate to="/admin/" replace />;
  // A saved session is still being restored: don't flash the sign-in form.
  if (!user && !sessionChecked && localStorage.getItem('token')) return <Preloader />;
  const open = (next, order) => setParams(order ? { tab: next, order } : { tab: next });
  return <PbdPage base="account">
    <Crumb current="My account" />
    {user
      ? <Dashboard key={user._id} user={user} tab={tab} orderId={params.get('order')} open={open} />
      : <SignedOut register={tab === 'register'} show={view => setParams(view === 'register' ? { tab: view } : {}, { replace: true })} />}
  </PbdPage>;
}
