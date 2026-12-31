import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { User } from 'lucide-react';
import { getCart } from '@/redux/actions/user/cartActions';
import { getWishlist } from '@/redux/actions/user/wishlistActions';
import { categoryPath } from '@/lib/slug';
import AnnouncementBar, { useAnnouncements } from '../AnnouncementBar';
import Icon, { PbdSprite } from './PbdIcon';
import usePbdCategories from './usePbdCategories';
import '@/page/user/others/about-v2.css';

// The PITBULL design header: floating pill over the page, mobile drawer and collection search.
export default function PbdHeader() {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const categories = usePbdCategories();
  const announcements = useAnnouncements();
  const cart = useSelector(state => state.cart?.cart || []);
  const wishlist = useSelector(state => state.wishlist?.wishlist || []);
  const user = useSelector(state => state.user?.user);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [query, setQuery] = useState('');
  const searchRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const closeTimer = useRef();
  const cartCount = cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  useEffect(() => { dispatch(getCart()); dispatch(getWishlist()); }, [dispatch, user]);
  useEffect(() => { setOpen(false); menuRef.current?.removeAttribute('open'); }, [location.pathname, location.search]);
  // The Safety Shoes menu closes on an outside click or Escape, and opens on hover with a mouse.
  useEffect(() => {
    const closeMenu = () => menuRef.current?.removeAttribute('open');
    const outside = event => { if (menuRef.current && !menuRef.current.contains(event.target)) closeMenu(); };
    const esc = event => { if (event.key === 'Escape') closeMenu(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc); };
  }, []);
  useEffect(() => {
    const update = () => setScrolled((window.scrollY || 0) > 32);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = event => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const shoeLinks = categories.map(category => [category.label, categoryPath(category)]);
  const matches = shoeLinks.filter(([name]) => name.toLowerCase().includes(query.toLowerCase().trim()));
  const fullSearch = `/search${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`;
  const openSearch = () => { searchRef.current?.showModal(); setTimeout(() => inputRef.current?.focus(), 0); };
  const closeSearch = () => searchRef.current?.close();
  const go = to => { closeSearch(); navigate(to); };
  const active = ({ isActive }) => (isActive ? 'active' : undefined);

  return <>
    <PbdSprite />
    <a className="skip" href="#main">Skip to content</a>
    <AnnouncementBar items={announcements} />
    <header className={`header header-v8${scrolled ? ' is-scrolled' : ''}`}>
      <div className="wrap nav">
        <Link className="logo" to="/" aria-label="PITBULL home"><img src="/images/home-v2/pitbull-logo.webp" alt="PITBULL Sicurezza" width="179" height="49" /></Link>
        <nav className="navlinks" aria-label="Primary navigation">
          <NavLink to="/" end className={active}>Home</NavLink>
          <NavLink to="/about-us" className={active}>About Us</NavLink>
          <NavLink to="/collections" end className={active}>Shop</NavLink>
          <details className="navdetails" ref={menuRef} onMouseEnter={event => { clearTimeout(closeTimer.current); if (window.matchMedia('(hover: hover)').matches) event.currentTarget.setAttribute('open', ''); }} onMouseLeave={() => { clearTimeout(closeTimer.current); closeTimer.current = setTimeout(() => menuRef.current?.removeAttribute('open'), 160); }}>
            <summary className={location.pathname.startsWith('/collections/') ? 'active' : undefined}>Safety Shoes <Icon name="chevron" className="chevron-icon" /></summary>
            <div className="dropdown" onClick={() => menuRef.current?.removeAttribute('open')}>
              <Link to="/collections" aria-current={location.pathname === '/collections' ? 'page' : undefined}>All Safety Shoes</Link>
              {shoeLinks.map(([name, to]) => <Link key={to} to={to} aria-current={location.pathname === to ? 'page' : undefined}>{name}</Link>)}
            </div>
          </details>
          <NavLink to="/track-order" className={active}>Track Order</NavLink>
          <NavLink to="/contact-us" className={active}>Contact</NavLink>
        </nav>
        <div className="nav-actions">
          <button className="icon-btn search" type="button" aria-label="Search safety shoe collections" onClick={openSearch}><Icon name="search" /></button>
          <Link className="icon-btn pbd-count-btn" to="/wishlist" aria-label={`Wishlist${wishlist.length ? `, ${wishlist.length} saved` : ''}`}><Icon name="heart" />{wishlist.length > 0 && <span className="pbd-count" aria-hidden="true">{wishlist.length > 99 ? '99+' : wishlist.length}</span>}</Link>
          <Link className="icon-btn" to="/account" aria-label={user ? 'My account' : 'Sign in or create an account'} title="Account"><User className="icon" aria-hidden="true" /></Link>
          <Link className="icon-btn pbd-count-btn" to="/cart" aria-label={`Shopping cart${cartCount ? `, ${cartCount} items` : ''}`}><Icon name="bag" />{cartCount > 0 && <span className="pbd-count" aria-hidden="true">{cartCount > 99 ? '99+' : cartCount}</span>}</Link>
          <Link className="btn primary" to="/collections">Shop Now <Icon name="arrow" action /></Link>
          <button className="icon-btn menu-toggle" type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(value => !value)}><Icon name={open ? 'close' : 'menu'} /></button>
        </div>
      </div>
      <nav className={`wrap mobile-nav${open ? ' open' : ''}`} id="mobile-nav" aria-label="Mobile navigation">
        <Link to="/">Home</Link>
        <Link to="/about-us">About Us</Link>
        <Link to="/collections">Shop</Link>
        <Link to="/collections">Safety Shoes — All Collections</Link>
        {shoeLinks.map(([name, to]) => <Link key={to} className="mobile-sub" to={to} aria-current={location.pathname === to ? 'page' : undefined}>{name}</Link>)}
        <Link to="/track-order">Track Order</Link>
        <Link to="/contact-us">Contact</Link>
        <Link to="/wishlist">Wishlist</Link>
        <Link to="/account">My Account</Link>
      </nav>
    </header>
    <dialog className="search-dialog" ref={searchRef} aria-labelledby="pbd-search-title" onClick={event => { if (event.target === searchRef.current) closeSearch(); }}>
      <div className="search-top">
        <h2 id="pbd-search-title">Find your collection</h2>
        <button className="icon-btn" type="button" aria-label="Close search" onClick={closeSearch}><Icon name="close" /></button>
      </div>
      <input ref={inputRef} type="search" value={query} placeholder="Search Executive, Sports Style, ESD, Industrial…" aria-label="Search collections" onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); go(fullSearch); } }} />
      <div className="search-results">
        {matches.map(([name, to]) => <a key={to} href={to} onClick={event => { event.preventDefault(); go(to); }}>{name}<Icon name="arrow" action /></a>)}
        {query.trim() && matches.length === 0 && <p>No matching collections. Try another search.</p>}
      </div>
      <a className="textlink" href="/collections" onClick={event => { event.preventDefault(); go('/collections'); }}>View all safety shoes<Icon name="arrow" action /></a>
      <a className="btn primary search-all" href={fullSearch} onClick={event => { event.preventDefault(); go(fullSearch); }}>Search all products<Icon name="arrow" action /></a>
      <a className="textlink" href={fullSearch} onClick={event => { event.preventDefault(); go(fullSearch); }}>Search all products<Icon name="arrow" action /></a>
    </dialog>
  </>;
}
