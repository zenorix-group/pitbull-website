import React, {useEffect, useId, useState} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {Search, User, Menu, X, ShoppingBag, Heart} from 'lucide-react';
import {useDispatch,useSelector} from 'react-redux';
import {getCart} from '../redux/actions/user/cartActions';
import {getWishlist} from '../redux/actions/user/wishlistActions';
import {readPreviewCart} from '../Common/preview-cart';
import logo from '../assets/pitbull-logo.png';
import './site-navbar.css';

const links=[
 ['Home','/'],
 ['About us','/about-us'],
 ['Shop','/collections'],
 ['Safety shoes','/collections?category=safety-shoes'],
 ['Work wear','/collections?category=work-wear'],
 ['My orders','/my-orders'],
];

export default function SiteNavbar(){
 const location=useLocation();
 const dispatch=useDispatch();const cart=useSelector(s=>s.cart.cart||[]);const user=useSelector(s=>s.user.user);
 const wishlist=useSelector(s=>s.wishlist?.wishlist||[]);
 const [previewCart,setPreviewCart]=useState(()=>readPreviewCart()||[]);
 useEffect(()=>{dispatch(getCart());dispatch(getWishlist());const refresh=()=>dispatch(getCart());const refreshPreview=()=>setPreviewCart(readPreviewCart()||[]);const refreshWishlist=()=>dispatch(getWishlist());window.addEventListener('guest_cart_updated',refresh);window.addEventListener('preview_cart_updated',refreshPreview);window.addEventListener('guest_wishlist_updated',refreshWishlist);return()=>{window.removeEventListener('guest_cart_updated',refresh);window.removeEventListener('preview_cart_updated',refreshPreview);window.removeEventListener('guest_wishlist_updated',refreshWishlist);};},[dispatch,user]);
 const usePreviewCart=!user&&!cart.length&&previewCart.length>0;
 const count=(usePreviewCart?previewCart:cart).reduce((sum,item)=>sum+Number(item.quantity||0),0);
 const wishlistCount=wishlist.length;
 const [open,setOpen]=useState(false);
 const menuId=useId();
 const heroPage=['/','/about-us','/collections'].includes(location.pathname);
 useEffect(()=>setOpen(false),[location.pathname,location.search]);
 const close=()=>setOpen(false);
 return <>
  <header className="site-navbar" onKeyDown={event=>{if(event.key==='Escape')close();}}>
   <Link className="site-navbar-brand" to="/" aria-label="PITBULL home" onClick={close}><img src={logo} alt="PITBULL Sicurezza"/></Link>
   <nav id={menuId} className={open?'site-navbar-links is-open':'site-navbar-links'} aria-label="Main navigation">
    {links.map(([label,to])=><Link key={label} className={label==='My orders'?'site-navbar-orders':''} to={to} onClick={close} aria-current={location.pathname+location.search===to?'page':undefined}>{label}</Link>)}
   </nav>
   <div className="site-navbar-actions">
    <Link className="site-navbar-icon" to="/collections" aria-label="Search products" onClick={close}><Search aria-hidden="true"/></Link>
    <Link className="site-navbar-icon" to="/dashboard/profile" aria-label="Profile" onClick={close}><User aria-hidden="true"/></Link>
    <Link className="site-navbar-icon site-navbar-wishlist" to="/wishlist" aria-label={`Wishlist${wishlistCount?`, ${wishlistCount} saved ${wishlistCount===1?'product':'products'}`:''}`} onClick={close}><Heart aria-hidden="true"/>{wishlistCount>0&&<span className="site-navbar-cart-count" aria-hidden="true">{wishlistCount>99?'99+':wishlistCount}</span>}</Link>
    <Link className="site-navbar-icon site-navbar-cart" to={usePreviewCart?'/cart?preview=1':'/cart'} aria-label={`Cart${count?`, ${count} ${count===1?'item':'items'}`:''}`} onClick={close}><ShoppingBag aria-hidden="true"/>{count>0&&<span className="site-navbar-cart-count" aria-hidden="true">{count>99?'99+':count}</span>}</Link>
    <Link className="site-navbar-shop" to="/collections" onClick={close}>Shop now</Link>
    <button className="site-navbar-menu" type="button" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls={menuId} onClick={()=>setOpen(value=>!value)}>{open?<X aria-hidden="true"/>:<Menu aria-hidden="true"/>}</button>
   </div>
  </header>
  {!heroPage&&<div className="site-navbar-spacer" aria-hidden="true"/>}
 </>;
}
