import React from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';
import {FaWhatsapp} from 'react-icons/fa';
import useBanner from '@/hooks/useBanner';
import {whatsappUrl} from '@/lib/storeContact';
import HomeBanner from './HomeBanner';
import poster from '../../../assets/pitbull-safety-video.png';
import {HomeProducts, HomePromotions, HomeReviews} from './HomeStorefront';
import ProductDiscovery from './ProductDiscovery';
import './homepage.css';
import './homepage-responsive.css';
import './hero.css';
import './banners.css';
import './typography.css';
import './testimonials.css';
import './product-cards.css';
import './workwear-cards.css';
const art=n=>n==='premium'?'/images/home/product-premium-original.png':`/images/home/${n}.jpg`;
const shoes=[['sport','Sports style safety','Performance-inspired safety shoes for active teams, site movement and daily use.','View series','#9cff00'],['executive','Executive style safety shoes','Cleaner, sharper footwear for supervisors, engineers and client-facing teams.','View series','#ffcf00'],['premium','Premium safety shoes','Flagship model families with strong color identity and international shelf impact.','View series','#ff6b00'],['esd','ESD electrical safety shoes','Dedicated ESD positioning for electrical, electronics and static-sensitive work zones.','View ESD range','#29aaff']];
const clothing=[['coverall','FR coverall','Flame-resistant positioning for oil & gas and high-risk industrial environments.','FR workwear','#29aaff'],['shirt','T-shirts + winterwear','High-visibility daily wear for logistics, supervisors and field teams.','Daily workwear','#ffcf00'],['uniform','Designer jacket + trouser','Structured workwear sets with a stronger site-ready appearance.','Heavy duty sets','#ff6b00'],['vest','Safety vest','High-visibility PPE for logistics, construction and access control teams.','Visibility range','#9cff00']];
function Button({children,to='/collections',secondary=false}){return <Link className={`ph-button ${secondary?'ph-secondary':''}`} to={to}>{children}</Link>}
function Heading({eyebrow,children,description}){return <div className="ph-heading"><div><span className="ph-eyebrow">{eyebrow}</span><h2>{children}</h2></div><p>{description}</p></div>}
function Ranges({items,numbered=false}){return <div className={`ph-ranges ${numbered?'':'ph-workwear-ranges'}`}>{items.map(([im,title,desc,label,color],i)=><article className="ph-range" key={im} style={{'--accent':color}}><div className="ph-range-image"><img src={!numbered&&im==='coverall'?'/images/home/workwear-coverall-original.png':art(im)} alt={title} loading="lazy"/>{numbered&&<span className="ph-number">0{i+1}</span>}</div><div className="ph-range-copy">{!numbered&&<span className="ph-eyebrow">{label}</span>}<h3>{title}</h3><p>{desc}</p><Link to={numbered && im === 'esd' ? '/collections?category=esd' : numbered ? '/collections?category=safety-shoes' : im === 'vest' ? '/collections?category=ppe' : '/collections?category=work-shoes'}>{numbered?label:'View range'} <ArrowRight size={12}/></Link></div></article>)}</div>}
function Banner({red=false,bulk=false}) {
 const variant = red ? 'red' : bulk ? 'bulk' : 'green';
 return <section className={`ph-original-banner ph-original-banner-${variant}`} aria-label={bulk?'Bulk orders and distributor enquiries':'Safety footwear collection'}>
  <img className="ph-original-banner-art" src={`/images/home/banner-${variant}-original.png`} alt="" loading="lazy" />
  {red ? <div className="ph-red-banner-content"><h2>One brand.<br/>Multiple buyer<br/>missions.</h2><Link to="/collections" className="ph-red-banner-button">Shop safety shoes <ArrowRight size={22}/></Link></div> : <>
   <h2 className="ph-banner-accessible">{bulk?'Make safety easy to buy.':'One brand. Multiple buyer missions.'}</h2>
   {bulk ? <><Link className="ph-banner-link ph-banner-quote-link" to="/contact-us" aria-label="Request quote"/><Link className="ph-banner-link ph-banner-products-link" to="/collections" aria-label="View products"/></> : <Link className="ph-banner-link ph-banner-shoes-link" to="/collections" aria-label="Shop safety shoes"/>}
  </>}
 </section>;
}
export default function Home2(){
 const {banners} = useBanner();
 return <main className="pitbull-home ph-home" id="home">
 <section className="ph-hero"><video autoPlay muted loop playsInline preload="auto" poster={art('hero')} aria-label="PITBULL safety footwear"><source src="/videos/pitbull-footage-hero.mp4" type="video/mp4"/></video><div className="ph-hero-shade"/><div className="ph-hero-bottom"><div className="ph-hero-copy"><h1>Engineered <em>for better</em><br/>safety</h1><p>A global-ready product shopping experience for safety shoes, industrial work wear and high-visibility PPE — built for distributors, contractors and professional teams.</p><div className="ph-actions"><Button>Explore products <ArrowRight size={15}/></Button><Button to="/contact-us" secondary>Request bulk quote</Button></div></div><div className="ph-stats">{[['3','Main categories'],['S1P/S3','Safety ready'],['B2B','Bulk enquiry']].map(([v,t])=><div key={v}><strong>{v}</strong><span>{t}</span></div>)}</div></div></section>
 <div className="ph-strip">{[['Safety shoes','Sports, executive, premium and ESD styles'],['Work wear','Coverall, jacket, trouser and work uniforms'],['Safety vest','Reflective and high-visibility PPE range']].map(([t,d])=><Link to="/collections" key={t}><strong>{t}</strong><span>{d}</span></Link>)}</div>
 <HomePromotions/>
 <section className="ph-section ph-categories"><Heading eyebrow="Shop by category" description="The homepage instantly guides customers into the main product families instead of feeling only like a brand presentation page.">Three clear paths<br/>for every buyer.</Heading><Link className="ph-view-all" to="/collections">View all →</Link><div className="ph-category-grid">{['category-green','category-red','category-green','category-red'].map((im,i)=><Link to="/collections" key={i}><img src={art(im)} alt={i%2?'Red safety footwear':'Green safety footwear'}/>{i>1&&<div><span className="ph-eyebrow">Category {i+1}</span><h3>Safety shoes</h3><span className="ph-mini-button">Shop safety shoes →</span></div>}</Link>)}</div></section>
 <HomeBanner banner={banners.banner1}/>
 <Banner/>
 <section className="ph-section"><Heading eyebrow="Safety footwear architecture" description="A strong eCommerce homepage helps buyers shop by work style, job function and safety requirement.">One brand.<br/>Multiple buyer missions.</Heading><Ranges items={shoes} numbered/></section>
 <HomeBanner banner={banners.banner2}/>
 <Banner red/>
 <section className="ph-section ph-safety"><Heading eyebrow="Safety system" description="Product storytelling stays simple, credible and visual. This section can later connect to real certification details, outsole specs and product comparison filters.">Every detail has<br/>a job.</Heading><video autoPlay muted loop playsInline preload="metadata" poster={poster} aria-label="PITBULL safety system in action"><source src="/videos/pitbull-footage-hero.mp4" type="video/mp4"/></video></section>
 <section className="ph-section"><Heading eyebrow="Work wear + PPE ecosystem" description="The brand can sell a full worksite ecosystem: footwear, FR coveralls, designer uniforms, jackets, trousers and safety vests.">Not only shoes, a<br/>complete safety identity.</Heading><Ranges items={clothing}/></section>
 <section className="ph-section ph-products"><Heading eyebrow="Shop PITBULL" description="Browse safety footwear, workwear and PPE.">Products</Heading><HomeProducts/></section>
 <ProductDiscovery/>
 <Banner bulk/>
 <HomeBanner banner={banners.banner3}/>
 <HomeReviews/>
 <a className="ph-whatsapp" href={whatsappUrl} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"><FaWhatsapp size={25}/></a>
 </main>;
}
