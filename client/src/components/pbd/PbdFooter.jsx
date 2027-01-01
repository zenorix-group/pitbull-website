import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { categoryPath } from '@/lib/slug';
import { analyticsAvailable, analyticsSettingsEvent } from '@/lib/analytics';
import { mainShowroom, mapSearch, showroomPhone, showroomPhoneUrl, storeEmail, whatsappUrl } from '@/lib/storeContact';
import Icon from './PbdIcon';
import usePbdCategories from './usePbdCategories';

// Back-to-top and WhatsApp buttons of the design.
export function PbdFloating() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const update = () => setShow((window.scrollY || 0) >= Math.min(600, Math.max(320, window.innerHeight * 0.65)));
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  const top = () => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return <>
    <a className="whatsapp" href={whatsappUrl} target="_blank" rel="noreferrer" aria-label="Contact PITBULL on WhatsApp"><Icon name="whatsapp" style={{ width: 25, height: 25 }} /></a>
    {show && <button className="back-top" type="button" title="Back to top" aria-label="Back to top" onClick={top}><Icon name="arrow-up" /></button>}
  </>;
}

export default function PbdFooter() {
  const categories = usePbdCategories();
  return <footer className="footer footer-v8">
    <div className="wrap">
      <div className="footer-grid">
        <div className="footer-intro">
          <Link className="logo" to="/"><img src="/images/home-v2/pitbull-logo.webp" alt="PITBULL Sicurezza" width="179" height="49" /></Link>
          <div className="footer-tagline">ENGINEERED FOR BETTER SAFETY</div>
          <p>PITBULL Sicurezza offers four specialist safety footwear collections for professionals, businesses and distribution partners.</p>
        </div>
        <div>
          <h3>Shop</h3>
          <ul>
            <li><Link to="/collections">All Safety Shoes</Link></li>
            {categories.map(category => <li key={category._id}><Link to={categoryPath(category)}>{category.label}</Link></li>)}
          </ul>
        </div>
        <div>
          <h3>Company</h3>
          <ul>
            <li><Link to="/about-us">About Us</Link></li>
            <li><Link to="/about-us#mission">Our Mission</Link></li>
            <li><Link to="/technology-safety">Technology &amp; Safety</Link></li>
            <li><Link to="/contact-us">Contact Us</Link></li>
          </ul>
        </div>
        <div>
          <h3>Support</h3>
          <ul>
            <li><Link to="/size-guide">Size &amp; Fit Guidance</Link></li>
            <li><Link to="/shipping-delivery">Shipping &amp; Delivery</Link></li>
            <li><Link to="/return-policy">Returns &amp; Refunds</Link></li>
            <li><Link to="/track-order">Track Order</Link></li>
            <li><Link to="/faqs">FAQs</Link></li>
          </ul>
        </div>
        <div>
          <h3>Business</h3>
          <ul>
            <li><Link to="/corporate-bulk">Bulk Orders</Link></li>
            <li><Link to="/corporate-bulk">Corporate Enquiries</Link></li>
            <li><Link to="/corporate-bulk">Distributor Enquiries</Link></li>
            <li><Link to="/corporate-bulk">Request a Quote</Link></li>
          </ul>
        </div>
        <div>
          <h3>Contact</h3>
          <ul>
            <li><a href={`mailto:${storeEmail}`}>{storeEmail}</a></li>
            <li><a href={showroomPhoneUrl}>{showroomPhone}</a></li>
            <li><a href={whatsappUrl} target="_blank" rel="noreferrer">WhatsApp</a></li>
            <li><a href={mapSearch(mainShowroom)} target="_blank" rel="noreferrer">Showrooms &amp; HQ</a></li>
          </ul>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} PITBULL. All rights reserved.</span>
        <div className="footer-legal">
          <Link to="/privacy-cookies">Privacy Policy</Link>
          <Link to="/terms-conditions">Terms &amp; Conditions</Link>
          <Link to="/shipping-delivery">Shipping &amp; Returns</Link>
          {analyticsAvailable && <button type="button" onClick={() => window.dispatchEvent(new Event(analyticsSettingsEvent))}>Analytics preferences</button>}
        </div>
      </div>
    </div>
  </footer>;
}
