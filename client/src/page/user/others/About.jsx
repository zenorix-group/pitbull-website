import React, {useEffect} from 'react';
import {Link} from 'react-router-dom';
import {Shield, Accessibility, Wrench, PencilRuler, CheckCircle2} from 'lucide-react';
import './about.css';
import './about-refinements.css';

const images='/images/about/';
const pillars=[
 ['Protection','Safety classifications and protective features integrated into the core architecture of every model.',Shield],
 ['Comfort','Breathable materials, padded contact zones and ergonomic fit designed for prolonged shifts.',Accessibility],
 ['Durability','High-grade materials and resilient outsole systems engineered to withstand harsh environments.',Wrench],
 ['Design','Modern silhouettes and purposeful detailing that bring a premium aesthetic to industrial gear.',PencilRuler],
];
const values=[
 ['Quality','We source robust materials and adhere to stringent manufacturing standards to ensure every shoe performs in demanding conditions.'],
 ['Integrity','Our safety classifications are authentic. What we promise in protection and performance is exactly what we deliver.'],
 ['Pioneering','We continuously explore new materials, sole technologies and design approaches to modernize traditional safety footwear.'],
 ['Well-being','We prioritize the long-term physical health and daily comfort of the people who rely on our products to do their jobs safely.'],
];
const industries=[
 ['Construction','Rugged designs prioritizing maximum protection, durability and support for uneven terrain and heavy-duty hazards.'],
 ['MEP & engineering','Versatile styles offering specialized protection like ESD features or metal-free components for technical environments.'],
 ['Industrial & manufacturing','Consistent performance models focused on slip resistance, impact protection and all-day comfort on hard floors.'],
 ['Logistics & transport','Lighter-weight options combining essential safety features with athletic mobility and breathability.'],
 ['Hospitality & service','Clean silhouettes delivering excellent slip resistance and fatigue reduction for long shifts on foot.'],
 ['Security & tactical','Discreet, professional styles engineered for agility, weather resistance and reliable performance.'],
];
const support=[
 'Selection guidance to match footwear with specific workplace risks and industry standards.',
 'Dedicated bulk enquiry handling for corporate teams, procurement departments and distributors.',
 'Detailed technical information and compliance documentation to support health and safety requirements.',
 'Stock coordination to ensure reliable supply for ongoing project needs.',
 'After-sales support to address product queries and ensure continued satisfaction.',
];
function Action({to,children,outline=false}){return <Link className={`pb-about-button ${outline?'pb-about-button-outline':''}`} to={to}>{children}</Link>}

export default function About(){
 useEffect(()=>{
  if (window.location.hash === '#mission') document.getElementById('mission')?.scrollIntoView();
  else window.scrollTo(0,0);
 },[]);
 return <main className="pb-about">
  <section className="pb-about-hero" aria-labelledby="about-title">
   <div className="pb-about-hero-inner"><span className="pb-about-eyebrow">About Pitbull</span><h1 id="about-title">Built on safety.<br/><em>Driven by better.</em></h1>
   <p>Pitbull Safety was created around a simple belief: professional safety footwear should protect people without compromising comfort, confidence or everyday wearability. That principle continues to shape how we approach product design, material selection and workplace performance.</p>
   <div className="pb-about-actions"><Action to="/collections">Explore products</Action><Action to="/contact-us" outline>Contact Pitbull</Action></div></div>
  </section>
  <section className="pb-about-story" aria-labelledby="about-story-title">
   <div className="pb-about-story-copy"><h2 id="about-story-title">A safety brand<br/>built to move forward.</h2><p>Pitbull’s journey is rooted in decades of safety-footwear experience and a strong connection to European footwear design. From its early development, the brand has focused on creating professional footwear that brings together safety, practical comfort, durable construction and a more modern visual identity.</p>
   <ul><li>The current Pitbull website identifies Mr. Thomas Kouat as the founder and describes the brand’s international growth across markets including Europe, the Middle East and Asia.</li><li>The product range has continued to expand across different safety classes, constructions, profiles and workplace requirements.</li><li>Today, Pitbull is positioned to serve both individual buyers and professional B2B requirements through product guidance, bulk supply and international-ready support.</li></ul></div>
   <img src={`${images}green-shoe.png`} alt="Black PITBULL safety boot with lime laces on an industrial concrete block"/>
  </section>
  <section className="pb-about-section pb-about-principles">
   <div className="pb-about-section-heading"><h2>Protection. Comfort.<br/>Durability. Design.</h2><p>A safety shoe is not a single protective feature. It is a system of materials, fit, support and performance working together. Pitbull develops and presents each model around the needs of the workplace and the people who wear it.</p></div>
   <div className="pb-about-pillars">{pillars.map(([title,description,Icon],i)=><article key={title}><div className="pb-about-pillar-top"><span>0{i+1}</span><Icon size={22} aria-hidden="true"/></div><h3>{title}</h3><p>{description}</p></article>)}</div>
  </section>
  <section className="pb-about-section pb-about-values" id="mission"><h2>What <em>guides the brand.</em></h2><div>{values.map(([title,description])=><article key={title}><h3>{title}</h3><p>{description}</p></article>)}</div></section>
  <section className="pb-about-section pb-about-technical"><h2>Built around real workplace needs.</h2><p>Pitbull safety footwear spans various models and construction methods. The following<br className="pb-about-desktop-break"/> highlights common technical features and capabilities found across the product range.</p><img src={`${images}technical-features.png`} alt="Technical footwear features: protective toe caps, anti-perforation midsoles, slip-resistant outsoles, water-repellent uppers, breathable linings, shock-absorbing heels, ESD performance, metal-free alternatives, heat-resistant soles and cold insulation." loading="lazy"/></section>
  <section className="pb-about-section pb-about-industries"><h2>The right shoe starts with the job.</h2><div>{industries.map(([title,description])=><article key={title}><h3>{title}</h3><p>{description}</p></article>)}</div></section>
  <section className="pb-about-support"><div><h2>More than a product<br/>transaction.</h2><ul>{support.map(text=><li key={text}><CheckCircle2 size={20} aria-hidden="true"/><span>{text}</span></li>)}</ul></div><img src={`${images}red-shoe.png`} alt="Black and red PITBULL safety boot on concrete" loading="lazy"/></section>
  <section className="pb-about-reach"><h2>International reach.<br/>Practical support.</h2><p>Pitbull’s catalogue and existing website reflect a business with regional and international market experience. The new digital platform should present the brand consistently to local, GCC, European and international buyers while directing enquiries to the correct team.</p></section>
  <section className="pb-about-closing"><h2>Safety starts with<br/><em>the right choice.</em></h2><div className="pb-about-actions"><Action to="/collections">Explore products</Action><Action to="/contact-us" outline>Talk to our team</Action></div></section>
 </main>;
}
