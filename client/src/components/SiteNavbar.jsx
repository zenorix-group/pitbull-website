import React, {useEffect, useId, useRef, useState} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {Search, Menu, X, ShoppingBag, Heart, ChevronDown} from 'lucide-react';
import {useDispatch,useSelector} from 'react-redux';
import axios from 'axios';
import {AnimatePresence, motion} from 'framer-motion';
import {URL} from '../Common/api';
import {getCart} from '../redux/actions/user/cartActions';
import {getWishlist} from '../redux/actions/user/wishlistActions';
import {readPreviewCart} from '../Common/preview-cart';
import logo from '../assets/pitbull-logo.png';
import AnnouncementBar,{useAnnouncements} from './AnnouncementBar';
import './site-navbar.css';

const links=[
 ['Home','/'],
 ['About us','/about-us'],
 ['Shop','/collections'],
 ['Safety shoes',null], // dropdown of shop categories
 ['My orders','/my-orders'],
 ['Contact','/contact-us'],
];

// Lists the active categories added in the admin panel; each one opens the shop filtered to it.
function SafetyShoesMenu({onNavigate}){
 const location=useLocation();
 const [open,setOpen]=useState(false);
 const [categories,setCategories]=useState([]);
 const ref=useRef(null);
 const menuId=useId();
 useEffect(()=>{
  const controller=new AbortController();
  // The catalog endpoint returns active categories with their ids alongside products.
  axios.get(`${URL}/public/catalog?limit=1`,{signal:controller.signal,timeout:16000})
   .then(({data})=>setCategories(Array.isArray(data?.categories)?data.categories:[]))
   .catch(()=>{});
  return()=>controller.abort();
 },[]);
 useEffect(()=>setOpen(false),[location.pathname,location.search]);
 useEffect(()=>{
  if(!open)return;
  const outside=event=>{if(ref.current&&!ref.current.contains(event.target))setOpen(false);};
  document.addEventListener('pointerdown',outside);
  return()=>document.removeEventListener('pointerdown',outside);
 },[open]);
 const activeId=new URLSearchParams(location.search).get('categoryId');
 return <div className={open?'site-navbar-dropdown is-open':'site-navbar-dropdown'} ref={ref}
  onKeyDown={event=>{if(event.key==='Escape'&&open){event.stopPropagation();setOpen(false);}}}>
  <button type="button" className="site-navbar-dropdown-toggle" aria-expanded={open} aria-controls={menuId} onClick={()=>setOpen(value=>!value)}>
   Safety shoes<ChevronDown aria-hidden="true"/>
  </button>
  <AnimatePresence>{open&&<motion.div id={menuId} className="site-navbar-dropdown-menu" initial={{opacity:0,y:-8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}} transition={{duration:.2}}>
   {categories.length?categories.map(category=><Link key={category._id} to={`/collections?categoryId=${category._id}`}
    aria-current={location.pathname==='/collections'&&activeId===String(category._id)?'page':undefined}
    onClick={()=>{setOpen(false);onNavigate();}}>{category.name}</Link>)
   :<span className="site-navbar-dropdown-empty">No categories yet</span>}
  </motion.div>}</AnimatePresence>
 </div>;
}

export default function SiteNavbar(){
 const location=useLocation();
 const dispatch=useDispatch();const cart=useSelector(s=>s.cart.cart||[]);const user=useSelector(s=>s.user.user);
 const wishlist=useSelector(s=>s.wishlist?.wishlist||[]);
 const [previewCart,setPreviewCart]=useState(()=>readPreviewCart()||[]);
 useEffect(()=>{dispatch(getCart());dispatch(getWishlist());const refresh=()=>dispatch(getCart());const refreshPreview=()=>setPreviewCart(readPreviewCart()||[]);const refreshWishlist=()=>dispatch(getWishlist());window.addEventListener('guest_cart_updated',refresh);window.addEventListener('preview_cart_updated',refreshPreview);window.addEventListener('guest_wishlist_updated',refreshWishlist);return()=>{window.removeEventListener('guest_cart_updated',refresh);window.removeEventListener('preview_cart_updated',refreshPreview);window.removeEventListener('guest_wishlist_updated',refreshWishlist);};},[dispatch,user]);
 const usePreviewCart=import.meta.env.DEV&&!user&&!cart.length&&previewCart.length>0;
 const count=(usePreviewCart?previewCart:cart).reduce((sum,item)=>sum+Number(item.quantity||0),0);
 const wishlistCount=wishlist.length;
 const [open,setOpen]=useState(false);
 const menuId=useId();
 const heroPage=['/','/about-us','/collections','/storefront'].includes(location.pathname);
 useEffect(()=>setOpen(false),[location.pathname,location.search]);
 const close=()=>setOpen(false);
 const announcements=useAnnouncements();
 const hasAnnouncement=announcements.length>0;
 return <>
  <AnnouncementBar items={announcements}/>
  <motion.header className={hasAnnouncement?"site-navbar has-announcement":"site-navbar"} initial={{opacity:0,y:-24}} animate={{opacity:1,y:0}} transition={{duration:.6,ease:[0.22,0.8,0.36,1]}} onKeyDown={event=>{if(event.key==='Escape')close();}}>
   <Link className="site-navbar-brand" to="/" aria-label="PITBULL home" onClick={close}><img src={logo} alt="PITBULL Sicurezza"/></Link>
   <nav id={menuId} className={open?'site-navbar-links is-open':'site-navbar-links'} aria-label="Main navigation">
    {links.map(([label,to])=>to===null?<SafetyShoesMenu key={label} onNavigate={close}/>:<Link key={label} className={label==='My orders'?'site-navbar-orders':''} to={to} onClick={close} aria-current={location.pathname+location.search===to?'page':undefined}>{label}</Link>)}
   </nav>
   <div className="site-navbar-actions">
    <Link className="site-navbar-icon" to="/collections" aria-label="Search products" onClick={close}><Search aria-hidden="true"/></Link>
    {/* Profile icon hidden for now; restore this line (and `User` in the lucide import) to bring it back.
    <Link className="site-navbar-icon" to="/dashboard/profile" aria-label="Profile" onClick={close}><User aria-hidden="true"/></Link> */}
    <Link className="site-navbar-icon site-navbar-wishlist" to="/wishlist" aria-label={`Wishlist${wishlistCount?`, ${wishlistCount} saved ${wishlistCount===1?'product':'products'}`:''}`} onClick={close}><Heart aria-hidden="true"/>{wishlistCount>0&&<span className="site-navbar-cart-count" aria-hidden="true">{wishlistCount>99?'99+':wishlistCount}</span>}</Link>
    <Link className="site-navbar-icon site-navbar-cart" to={usePreviewCart?'/cart?preview=1':'/cart'} aria-label={`Cart${count?`, ${count} ${count===1?'item':'items'}`:''}`} onClick={close}><ShoppingBag aria-hidden="true"/>{count>0&&<span className="site-navbar-cart-count" aria-hidden="true">{count>99?'99+':count}</span>}</Link>
    <Link className="site-navbar-shop" to="/collections" onClick={close}>Shop now</Link>
    <button className="site-navbar-menu" type="button" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls={menuId} onClick={()=>setOpen(value=>!value)}>{open?<X aria-hidden="true"/>:<Menu aria-hidden="true"/>}</button>
   </div>
  </motion.header>
  {!heroPage&&<div className={hasAnnouncement?"site-navbar-spacer has-announcement":"site-navbar-spacer"} aria-hidden="true"/>}
 </>;
}
