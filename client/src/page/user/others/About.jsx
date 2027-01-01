import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import PbdHeader from '@/components/pbd/PbdHeader';
import PbdFooter, { PbdFloating } from '@/components/pbd/PbdFooter';
import Icon from '@/components/pbd/PbdIcon';
import './home-v2.css';
import './home-v2-extra.css';
import './about-v2.css';

// Markup and copy follow the design reference pages/about-us.html.
const PRINCIPLES = [
  ['Protection', 'Match model-specific protection features to the requirements of the workplace.'],
  ['Comfort', 'Consider fit, movement and the demands of the working day.'],
  ['Durability', 'Focus on materials and construction suited to the intended working conditions.'],
  ['Design', 'Bring practical functionality and professional styling together.'],
];

export default function About() {
  useEffect(() => {
    if (window.location.hash === '#mission') document.getElementById('mission')?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, []);

  return <div className="pbd pbd-page">
    <PbdHeader />
    <main className="v1 about-v3" id="main">
      <div className="wrap">
        <nav className="v1-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">About Us</span></nav>
        <section className="about-intro" aria-labelledby="about-title">
          <div className="about-copy">
            <div className="eyebrow">ABOUT PITBULL</div>
            <h1 id="about-title">Built on safety.<br /><span>Driven by better.</span></h1>
            <p className="about-lead">Professional safety footwear for the demands of the working day.</p>
            <p>PITBULL brings together workplace protection, practical comfort and contemporary design. From industrial environments to professional settings, our four specialist footwear collections offer different approaches to the needs of modern work.</p>
          </div>
          <div className="about-visual"><img src="/images/about-v2/about-campaign.webp" alt="PITBULL black and lime safety footwear campaign image" width="960" height="540" /></div>
        </section>
        <section id="mission" className="about-principles" aria-labelledby="principles-title">
          <div className="about-section-head">
            <div><div className="eyebrow">OUR MISSION</div><h2 id="principles-title">Protection with purpose<span>.</span></h2></div>
            <p>Our mission is to bring together workplace protection, everyday comfort and contemporary design, helping professionals work with confidence.</p>
          </div>
          <div className="about-grid">
            {PRINCIPLES.map(([title, text], i) => <article className="v1-panel" key={title}><span className="about-number" aria-hidden="true">0{i + 1}</span><h3>{title}</h3><p>{text}</p></article>)}
          </div>
          <Link className="about-tech" to="/technology-safety">Explore our technology and safety standards <Icon name="arrow" /></Link>
        </section>
        <section className="about-close" aria-labelledby="close-title">
          <div><div className="eyebrow">WORKING TOGETHER</div><h2 id="close-title">Ready to work with confidence<span>?</span></h2><p>Explore Executive, Sports Style, ESD and Industrial safety footwear, or speak to our team about your business requirements.</p></div>
          <div className="v1-actions">
            <Link className="btn primary" to="/collections">Explore footwear <Icon name="arrow" /></Link>
            <Link className="btn ghost" to="/corporate-bulk">Corporate enquiries <Icon name="arrow" /></Link>
          </div>
        </section>
      </div>
    </main>
    <PbdFooter />
    <PbdFloating />
  </div>;
}
