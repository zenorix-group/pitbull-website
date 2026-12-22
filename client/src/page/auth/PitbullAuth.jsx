import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { Eye, EyeOff, ArrowRight, X } from 'lucide-react';
import { GoogleLogin, GoogleOAuthProvider, useGoogleOAuth } from '@react-oauth/google';
import { GOOGLE_ID } from '../../Common/configurations';
import { loginUser, signUpUser, googleLoginOrSignUp } from '../../redux/actions/userActions';
import { updateError } from '../../redux/reducers/userSlice';
import './pitbull-auth.css';
import AdminSignIn from './AdminSignIn';

const readRememberedEmail = () => { try { return localStorage.getItem('pitbull_remembered_email') || ''; } catch { return ''; } };
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || GOOGLE_ID;

function GoogleSignIn({ signup, termsAccepted, busy, onSuccess }) {
  const { scriptLoadedSuccessfully } = useGoogleOAuth();
  const [width, setWidth] = useState(360); const ref = useRef(null);
  useEffect(() => { const observer = new ResizeObserver(([entry]) => setWidth(Math.min(400, Math.floor(entry.contentRect.width)))); if (ref.current) observer.observe(ref.current); return () => observer.disconnect(); }, []);
  const disabled = busy || (signup && !termsAccepted);
  return <div className="pa-google-area" ref={ref}>
    {scriptLoadedSuccessfully && !disabled ? <GoogleLogin key={width} onSuccess={onSuccess} onError={() => onSuccess(null)} theme="filled_black" size="large" text="continue_with" shape="rectangular" width={String(width)} context={signup ? 'signup' : 'signin'} /> : <button className="pa-google-placeholder" type="button" disabled aria-describedby={signup && !termsAccepted ? 'pa-consent-hint' : undefined}><span className="pa-google-g" aria-hidden="true">G</span>Continue with Google</button>}
  </div>;
}

function PasswordMeter({ password }) {
  const score = password ? [password.length >= 8, /[a-z]/.test(password) && /[A-Z]/.test(password), /\d/.test(password), /[^a-zA-Z0-9]/.test(password)].filter(Boolean).length : 0;
  const strength = password ? ['Weak', 'Weak', 'Fair', 'Good', 'Strong'][score] : '';
  return <div className="pa-strength" aria-label={password ? `Password strength: ${strength}` : 'Password strength'}><div aria-hidden="true">{[1,2,3,4].map(n => <span key={n} className={n <= score ? 'is-filled' : ''} />)}</div><span>{strength}</span></div>;
}

function AuthContent({ signup = false, admin = false, googleUnavailable = false }) {
  const { user, loading, error } = useSelector(state => state.user);
  const dispatch = useDispatch(), navigate = useNavigate(); const [params] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [remember, setRemember] = useState(() => !!readRememberedEmail());
  const redirect = params.get('redirect');
  const safeRedirect = redirect?.startsWith('/') && !redirect.startsWith('//') && !redirect.includes('\\') && !/^\/(login|register)(?:[/?#]|$)/.test(redirect) ? redirect : '/';
  const authLink = path => redirect && safeRedirect !== '/' ? `${path}?${new URLSearchParams({redirect:safeRedirect})}` : path;
  const adminRedirect = /^\/admin(?:\/|$)/.test(safeRedirect) && !/^\/admin\/login(?:[/?#]|$)/.test(safeRedirect)
    ? safeRedirect : '/admin/';
  const adminSignIn = !signup && (admin || adminRedirect === safeRedirect);
  useEffect(() => { window.scrollTo(0, 0); dispatch(updateError('')); return () => { dispatch(updateError('')); }; }, [dispatch, signup]);
  useEffect(() => {
    if (!user) return;
    if (['admin', 'superAdmin'].includes(user.role)) {
      navigate(adminSignIn ? adminRedirect : '/admin/', { replace: true });
    } else if (!adminSignIn) {
      navigate(safeRedirect, { replace: true });
    }
  }, [user, safeRedirect, adminSignIn, adminRedirect, navigate]);
  const initialValues = { firstName:'', lastName:'', email:signup ? '' : readRememberedEmail(), phoneNumber:'', password:'', terms:false, referralCode:signup ? params.get('ref')?.slice(0,12) || '' : '' };
  const schema = Yup.object({
    email: Yup.string().trim().email('Enter a valid email address.').required('Email address is required.'),
    password: signup ? Yup.string().min(8, 'Use at least 8 characters.').matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).+$/, 'Include uppercase and lowercase letters, a number and a symbol.').required('Password is required.') : Yup.string().required('Password is required.'),
    ...(signup ? { firstName:Yup.string().trim().required('First name is required.'), lastName:Yup.string().trim().required('Last name is required.'), phoneNumber:Yup.string().test('phone','Enter a valid phone number (8–15 digits).', v => /^\+?[\d\s().-]+$/.test(v || '') && (v || '').replace(/\D/g,'').length >= 8 && (v || '').replace(/\D/g,'').length <= 15).required('Phone number is required.'), terms:Yup.boolean().oneOf([true], 'Please agree to the Terms & Conditions and Privacy Policy.') } : {}),
  });
  const submit = async values => {
    setFormError('');
    try {
      if (signup) {
        const data = new FormData();
        for (const name of ['firstName','lastName','email','password','phoneNumber']) data.append(name, name === 'phoneNumber' ? values[name].replace(/\D/g,'') : name === 'password' ? values[name] : values[name].trim());
        if (values.referralCode.trim()) data.append('referralCode', values.referralCode.trim());
        await dispatch(signUpUser(data)).unwrap();
      } else {
        const account = await dispatch(loginUser({email:values.email.trim(), password:values.password})).unwrap();
        if (adminSignIn && !['admin', 'superAdmin'].includes(account.role)) {
          setFormError('This account does not have admin access. Use your PITBULL admin credentials.');
        }
        try { if (remember) localStorage.setItem('pitbull_remembered_email', values.email.trim()); else localStorage.removeItem('pitbull_remembered_email'); } catch { /* Remembering an email is optional. */ }
      }
    } catch { /* The authentication reducer displays the server error below. */ }
  };
  const googleSuccess = async (response, referralCode) => {
    if (!response?.credential) { setFormError('Google sign-in could not complete. Please try again.'); return; }
    setFormError(''); try { await dispatch(googleLoginOrSignUp({ ...response, referralCode })).unwrap(); } catch { /* Server errors are displayed below. */ }
  };
  return <main className={`pa-page ${signup ? 'pa-signup' : 'pa-signin'}`}>
    <section className="pa-card" aria-labelledby="pa-title">
      {adminSignIn && <Link className="pa-cancel" to="/" aria-label="Cancel and return to the storefront"><X size={18} aria-hidden="true" /></Link>}
      <div className="pa-art"><img src={`/images/auth/sign-${signup ? 'up' : 'in'}-art.png`} alt={signup ? 'Protection starts here. Safety footwear worn in a workshop.' : 'Built for the workday. Engineered safety footwear for demanding environments.'} /></div>
      <div className="pa-content"><header><p className="pa-eyebrow">{adminSignIn ? 'PITBULL Admin Panel' : signup ? 'Welcome to Pitbull' : 'Welcome back'}</p><h1 id="pa-title">{adminSignIn ? 'Admin sign-in' : signup ? 'Create an account' : 'Sign In'}</h1><p className="pa-intro">{adminSignIn ? 'Use your PITBULL admin email and password.' : signup ? 'Enter your details to access premium safety gear.' : 'Access your orders, wishlist and account.'}</p></header>
      <Formik initialValues={initialValues} validationSchema={schema} onSubmit={submit}>
        {({values, errors, touched, isSubmitting}) => {
          const busy = loading || isSubmitting;
          const field = (name, title, placeholder, type = 'text', autocomplete = name) => <div className="pa-field"><label htmlFor={`pa-${name}`}>{title}</label><Field id={`pa-${name}`} name={name} type={type} placeholder={placeholder} autoComplete={autocomplete} aria-invalid={!!(touched[name] && errors[name])} aria-describedby={touched[name] && errors[name] ? `pa-${name}-error` : undefined} /><ErrorMessage id={`pa-${name}-error`} name={name} component="p" className="pa-error" /></div>;
          return <><Form className="pa-form" noValidate>
            {signup && <div className="pa-name-fields">{field('firstName','First name','John','text','given-name')}{field('lastName','Last name','Doe','text','family-name')}</div>}
            {field('email','Email address','john.doe@example.com','email','email')}
            {signup && field('phoneNumber','Phone number','+1 (555) 000-0000','tel','tel')}
            {signup && <div className="pa-field"><label htmlFor="pa-referral">Referral code (optional)</label><Field id="pa-referral" name="referralCode" maxLength={12} autoComplete="off" /></div>}
            <div className="pa-field"><label htmlFor="pa-password">Password</label><div className="pa-password-input"><Field id="pa-password" name="password" type={showPassword ? 'text' : 'password'} placeholder="••••••••" autoComplete={signup ? 'new-password' : 'current-password'} aria-invalid={!!(touched.password && errors.password)} aria-describedby={touched.password && errors.password ? 'pa-password-error' : signup ? 'pa-password-help' : undefined} /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)}>{showPassword ? <Eye size={19}/> : <EyeOff size={19}/>}</button></div><PasswordMeter password={values.password} /><ErrorMessage id="pa-password-error" name="password" component="p" className="pa-error" />{signup && <span id="pa-password-help" className="pa-password-help">8+ characters, uppercase, lowercase, number and symbol.</span>}</div>
            {signup ? <div className="pa-consent"><label><Field type="checkbox" name="terms" aria-describedby="pa-terms-error" /> <span>I agree to the <Link to="/return-policy">Terms &amp; Conditions</Link> and <Link to="/return-policy">Privacy Policy</Link></span></label><ErrorMessage id="pa-terms-error" name="terms" component="p" className="pa-error" /></div> : <div className="pa-login-options"><label><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />Remember me</label><Link to="/forgot-password">Forgot Password ?</Link></div>}
            {(error || formError) && <p role="alert" className="pa-error pa-server-error">{typeof error === 'string' && error ? error : formError || 'Unable to sign in. Please try again.'}</p>}
            <button className="pa-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}<ArrowRight size={19}/></button>
          </Form>
          {!adminSignIn && <><div className="pa-divider"><span>or</span></div>
          <GoogleSignIn signup={signup} termsAccepted={values.terms} busy={busy} onSuccess={response => googleSuccess(response, signup ? values.referralCode : undefined)} />
          {googleUnavailable && <p className="pa-error" role="status">Google sign-in could not load. Please use your email and password.</p>}
          {signup && !values.terms && <span id="pa-consent-hint" className="pa-google-hint">Agree to the terms to continue with Google.</span>}
          <p className="pa-switch">{signup ? 'Already have an account?' : 'Don’t have an account?'} <Link to={authLink(signup ? '/login' : '/register')}>{signup ? 'Sign in' : 'Create an account'}</Link></p></>}
          </>;
        }}
      </Formik></div>
    </section>
  </main>;
}

export default function PitbullAuth({ signup = false, admin = false }) {
  const [googleUnavailable, setGoogleUnavailable] = useState(false);
  if (admin) return <AdminSignIn />;
  return <GoogleOAuthProvider clientId={googleClientId} onScriptLoadError={() => setGoogleUnavailable(true)}><AuthContent key={signup ? 'signup' : 'signin'} signup={signup} googleUnavailable={googleUnavailable} /></GoogleOAuthProvider>;
}
