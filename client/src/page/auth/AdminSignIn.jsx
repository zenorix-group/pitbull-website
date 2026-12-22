import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { loginUser } from '../../redux/actions/userActions';
import { updateError } from '../../redux/reducers/userSlice';
import PbdHeader from '@/components/pbd/PbdHeader';
import PbdFooter from '@/components/pbd/PbdFooter';
import Icon from '@/components/pbd/PbdIcon';
import '../user/others/home-v2.css';
import '../user/others/home-v2-extra.css';
import '../user/others/about-v2.css';
import './admin-signin-v2.css';

const rememberKey = 'pitbull_remembered_email';
const readRemembered = () => { try { return localStorage.getItem(rememberKey) || ''; } catch { return ''; } };

// Layout and classes follow the design reference pages/my-account.html (sign-in view), for the admin panel.
export default function AdminSignIn() {
  const { user, loading, error } = useSelector(state => state.user);
  const dispatch = useDispatch(), navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(readRemembered);
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(() => !!readRemembered());
  const [formError, setFormError] = useState('');
  const redirect = params.get('redirect') || '';
  const safe = redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.includes('\\') && /^\/admin(?:\/|$)/.test(redirect) && !/^\/admin\/login(?:[/?#]|$)/.test(redirect) ? redirect : '/admin/';

  useEffect(() => { window.scrollTo(0, 0); dispatch(updateError('')); return () => { dispatch(updateError('')); }; }, [dispatch]);
  useEffect(() => {
    if (user && ['admin', 'superAdmin'].includes(user.role)) navigate(safe, { replace: true });
  }, [user, safe, navigate]);

  async function submit(event) {
    event.preventDefault();
    setFormError('');
    if (!email.trim() || !password) { setFormError('Enter your admin email and password.'); return; }
    try {
      const account = await dispatch(loginUser({ email: email.trim(), password })).unwrap();
      if (!['admin', 'superAdmin'].includes(account.role)) setFormError('This account does not have admin access. Use your PITBULL admin credentials.');
      try { if (remember) localStorage.setItem(rememberKey, email.trim()); else localStorage.removeItem(rememberKey); } catch { /* Remembering an email is optional. */ }
    } catch { /* The authentication reducer shows the server error below. */ }
  }
  const message = formError || (typeof error === 'string' ? error : '');

  return <div className="pbd pbd-page">
    <PbdHeader />
    <main className="account" id="main">
      <div className="wrap">
        <nav className="account-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Admin sign in</span></nav>
        <div className="auth-shell">
          <aside className="auth-art" aria-hidden="true">
            <img src="/images/v2/auth-art.webp" alt="" />
            <div className="art-content"><h2>Built for the<br />workday.</h2><p>Engineered safety footwear for demanding environments.</p></div>
          </aside>
          <div className="auth-content">
            <nav className="auth-tabs" aria-label="Account access"><span className="auth-tab" aria-current="page">Admin sign in</span></nav>
            <section aria-labelledby="login-title">
              <h1 id="login-title">Welcome back<span>.</span></h1>
              <p className="intro">Sign in with your PITBULL admin email and password to manage the store.</p>
              <form onSubmit={submit} noValidate>
                <label className="field">Email address <span className="req">*</span>
                  <input type="email" name="email" autoComplete="username" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
                </label>
                <div className="field-group">
                  <label className="field" htmlFor="login-password">Password <span className="req">*</span></label>
                  <div className="password">
                    <input id="login-password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
                    <button type="button" className="reveal" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow(value => !value)}>{show ? 'Hide' : 'Show'}</button>
                  </div>
                </div>
                <div className="form-options">
                  <label className="check"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /> Remember me</label>
                  <Link className="plain" to="/forgot-password">Forgot password?</Link>
                </div>
                <button className="btn primary submit" type="submit" disabled={loading}>{loading ? 'Please wait…' : 'Sign in'} <Icon name="arrow" /></button>
                {message && <p className="feedback error" role="alert">{message}</p>}
              </form>
              <p className="auth-note">Not an administrator? <Link className="plain" to="/">Return to the storefront</Link></p>
            </section>
          </div>
        </div>
      </div>
    </main>
    <PbdFooter />
  </div>;
}
