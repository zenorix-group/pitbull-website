import React from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';
import {motion} from 'framer-motion';
import {EASE} from '@/components/motion/StorefrontMotion';
import {FaWhatsapp} from 'react-icons/fa';
import useBanner from '@/hooks/useBanner';
import {whatsappUrl} from '@/lib/storeContact';
import HomeBanner from './HomeBanner';
import poster from '../../../assets/pitbull-safety-video.png';
import {HomeCategorySection, HomeProducts, HomePromotions, HomeReviews} from './HomeStorefront';
import './homepage.css';
import './homepage-responsive.css';
import './hero.css';
import './banners.css';
import './typography.css';
import './testimonials.css';
import './product-cards.css';
import './workwear-cards.css';
import './category-cards.css';
// Hero entrance: headline, copy, buttons and stats rise in one after another.
const heroStagger={hidden:{},visible:{transition:{staggerChildren:.12,delayChildren:.15}}};
const statsStagger={hidden:{},visible:{transition:{staggerChildren:.1,delayChildren:.5}}};
const heroItem={hidden:{opacity:0,y:28},visible:{opacity:1,y:0,transition:{duration:.75,ease:EASE}}};
const art=n=>n==='premium'?'/images/home/product-premium-original.png':`/images/home/${n}.jpg`;
// Homepage category sections. `match` finds the category the admin created by its name.
const categorySections={
 executive:{eyebrow:'Executive safety shoes',title:<>Premium style.<br/>Professional protection.</>,description:'Cleaner, sharper safety footwear for supervisors, engineers and client-facing teams.',match:/executive/i,shopLabel:'Shop executive shoes',accent:'#9cff00'},
 sport:{eyebrow:'Sport style safety shoes',title:<>Lightweight comfort.<br/>Dynamic performance.</>,description:'Performance-inspired safety shoes for active teams, site movement and daily use.',match:/sport/i,shopLabel:'Shop sport style shoes',accent:'#ffcf00'},
 esd:{eyebrow:'ESD safety shoes',title:<>Advanced protection.<br/>Controlled static discharge.</>,description:'Dedicated ESD footwear for electrical, electronics and static-sensitive work zones.',match:/\besd\b|electrical/i,shopLabel:'Shop ESD shoes',accent:'#ff6b00'},
 industrial:{eyebrow:'Industrial safety shoes',title:<>Heavy-duty protection.<br/>Maximum durability.</>,description:'Rugged safety footwear built for construction, logistics and heavy industry.',match:/industrial/i,shopLabel:'Shop industrial shoes',accent:'#29aaff'},
};
const clothing=[['coverall','FR coverall','Flame-resistant positioning for oil & gas and high-risk industrial environments.','FR workwear','#29aaff'],['shirt','T-shirts + winterwear','High-visibility daily wear for logistics, supervisors and field teams.','Daily workwear','#ffcf00'],['uniform','Designer jacket + trouser','Structured workwear sets with a stronger site-ready appearance.','Heavy duty sets','#ff6b00'],['vest','Safety vest','High-visibility PPE for logistics, construction and access control teams.','Visibility range','#9cff00']];
function Button({children,to='/collections',secondary=false}){return <Link className={`ph-button ${secondary?'ph-secondary':''}`} to={to}>{children}</Link>}
function Heading({eyebrow,children,description}){return <div className="ph-heading"><div><span className="ph-eyebrow">{eyebrow}</span><h2>{children}</h2></div><p>{description}</p></div>}
function Ranges({items,numbered=false}){return <div className={`ph-ranges ${numbered?'':'ph-workwear-ranges'}`}>{items.map(([im,title,desc,label,color],i)=><article className="ph-range" key={im} style={{'--accent':color}}><div className="ph-range-image"><img src={!numbered&&im==='coverall'?'/images/home/workwear-coverall-original.png':art(im)} alt={title} loading="lazy"/>{numbered&&<span className="ph-number">0{i+1}</span>}</div><div className="ph-range-copy">{!numbered&&<span className="ph-eyebrow">{label}</span>}<h3>{title}</h3><p>{desc}</p><Link to={numbered && im === 'esd' ? '/collections?category=esd' : numbered ? '/collections?category=safety-shoes' : im === 'vest' ? '/collections?category=ppe' : '/collections?category=work-shoes'}>{numbered?label:'View range'} <ArrowRight size={12}/></Link></div></article>)}</div>}
function Banner({red=false,bulk=false}) {
 const variant = red ? 'red' : bulk ? 'bulk' : 'green';
 return <section className={`ph-original-banner ph-original-banner-${variant}`} aria-label={bulk?'Bulk orders and distributor enquiries':'Safety footwear collection'}>
  {/* Green and bulk use "-clean" copies of the artwork with the drawn buttons painted out; real buttons sit on top. */}
  <img className="ph-original-banner-art" src={`/images/home/banner-${variant}-${red ? 'original' : 'clean'}.png`} alt="" loading="lazy" />
  {red ? <div className="ph-red-banner-content"><h2>One brand.<br/>Multiple buyer<br/>missions.</h2><Link to="/collections" className="ph-red-banner-button">Shop safety shoes <ArrowRight size={22}/></Link></div> : <>
   <h2 className="ph-banner-accessible">{bulk?'Make safety easy to buy.':'One brand. Multiple buyer missions.'}</h2>
   {bulk ? <div className="ph-banner-actions ph-banner-actions-bulk"><Link className="ph-banner-cta" to="/contact-us">Request quote</Link><Link className="ph-banner-cta ph-banner-cta-secondary" to="/collections">View products</Link></div> : <div className="ph-banner-actions ph-banner-actions-green"><Link className="ph-banner-cta" to="/collections">Shop safety shoes <ArrowRight size={16}/></Link></div>}
  </>}
 </section>;
}
export default function Home2(){
 const {banners} = useBanner();
 return <main className="pitbull-home ph-home" id="home">
 <section className="ph-hero"><video autoPlay muted loop playsInline preload="metadata" poster={art('hero')} aria-label="PITBULL safety footwear"><source src="/videos/pitbull-footage-hero.mp4" type="video/mp4"/></video><div className="ph-hero-shade"/><div className="ph-hero-bottom"><motion.div className="ph-hero-copy" variants={heroStagger} initial="hidden" animate="visible"><motion.h1 variants={heroItem}>Engineered <em>for better</em><br/>safety</motion.h1><motion.p variants={heroItem}>A global-ready product shopping experience for safety shoes, industrial work wear and high-visibility PPE — built for distributors, contractors and professional teams.</motion.p><motion.div className="ph-actions" variants={heroItem}><Button>Explore products <ArrowRight size={15}/></Button><Button to="/contact-us" secondary>Request bulk quote</Button></motion.div></motion.div><motion.div className="ph-stats" variants={statsStagger} initial="hidden" animate="visible">{[['3','Main categories'],['S1P/S3','Safety ready'],['B2B','Bulk enquiry']].map(([v,t])=><motion.div key={v} variants={heroItem} whileHover={{y:-4}}><strong>{v}</strong><span>{t}</span></motion.div>)}</motion.div></div></section>
 <div className="ph-strip">{[['Safety shoes','Sports, executive, premium and ESD styles'],['Work wear','Coverall, jacket, trouser and work uniforms'],['Safety vest','Reflective and high-visibility PPE range']].map(([t,d])=><Link to="/collections" key={t}><strong>{t}</strong><span>{d}</span></Link>)}</div>
 <HomePromotions/>
 <section className="ph-section ph-categories"><Heading eyebrow="Shop by category" description="The homepage instantly guides customers into the main product families instead of feeling only like a brand presentation page.">Three clear paths<br/>for every buyer.</Heading><Link className="ph-view-all" to="/collections">View all →</Link><div className="ph-category-cards">{[
  ['category-executive','Executive safety shoes','Premium Style. Professional Protection.','#9cff00'],
  ['category-sport','Sport style safety shoes','Lightweight Comfort. Dynamic Performance.','#ffcf00'],
  ['category-esd','ESD safety shoes','Advanced Protection. Controlled Static Discharge.','#ff6b00'],
  ['category-industrial','Industrial safety shoes','Heavy-Duty Protection. Maximum Durability.','#29aaff'],
 ].map(([im,title,tagline,color])=><Link className="ph-category-card" to="/collections" key={title} style={{'--accent':color}}><div className="ph-category-card-image"><img src={art(im)} alt={title} loading="lazy"/></div><div className="ph-category-card-copy"><h3>{title}</h3><p>{tagline}</p><span className="ph-category-card-link">Shop now <ArrowRight size={13}/></span></div></Link>)}</div></section>
 <HomeBanner banner={banners.banner1}/>
 <Banner/>
 <HomeCategorySection {...categorySections.executive}/>
 <HomeCategorySection {...categorySections.sport}/>
 <HomeBanner banner={banners.banner2}/>
 <Banner red/>
 <HomeCategorySection {...categorySections.esd}/>
 <HomeCategorySection {...categorySections.industrial}/>
 <section className="ph-section ph-safety"><Heading eyebrow="Safety system" description="Product storytelling stays simple, credible and visual. This section can later connect to real certification details, outsole specs and product comparison filters.">Every detail has<br/>a job.</Heading><video autoPlay muted loop playsInline preload="metadata" poster={poster} aria-label="PITBULL safety system in action"><source src="/videos/pitbull-footage-hero.mp4" type="video/mp4"/></video></section>
 {/* Temporarily hidden: only shoes are sold for now. Uncomment to restore the work wear + PPE section.
 <section className="ph-section"><Heading eyebrow="Work wear + PPE ecosystem" description="The brand can sell a full worksite ecosystem: footwear, FR coveralls, designer uniforms, jackets, trousers and safety vests.">Not only shoes, a<br/>complete safety identity.</Heading><Ranges items={clothing}/></section>
 */}
 <section className="ph-section ph-products"><Heading eyebrow="All products · Shop PITBULL" description="Certified safety footwear for every kind of workday — executive, sport style, ESD and heavy-duty industrial. Protective toe caps, slip-resistant soles and all-day comfort, ready to order.">The full<br/>range.</Heading><HomeProducts/></section>
 <Banner bulk/>
 <HomeBanner banner={banners.banner3}/>
 <HomeReviews/>
 <a className="ph-whatsapp" href={whatsappUrl} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"><FaWhatsapp size={25}/></a>
 </main>;
}
