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
import {HomeCategorySection, HomeProducts, HomePromotions, HomeReviews, useHomeCategories} from './HomeStorefront';
import {HOME_DEFAULTS} from '@/lib/homeContent';
import {getImageUrl} from '@/Common/functions';
import {URL} from '@/Common/api';
import useHomeContent from '@/hooks/useHomeContent';
import richText from '@/lib/richText';
import BackToTop from '@/components/BackToTop';
import './homepage.css';
import './homepage-responsive.css';
import './hero.css';
import './banners.css';
import './typography.css';
import './testimonials.css';
import './product-cards.css';
import './workwear-cards.css';
import './category-cards.css';
import './card-design.css';
// Hero entrance: headline, copy, buttons and stats rise in one after another.
const heroStagger={hidden:{},visible:{transition:{staggerChildren:.12,delayChildren:.15}}};
const statsStagger={hidden:{},visible:{transition:{staggerChildren:.1,delayChildren:.5}}};
const heroItem={hidden:{opacity:0,y:28},visible:{opacity:1,y:0,transition:{duration:.75,ease:EASE}}};
const art=n=>n==='premium'?'/images/home/product-premium-original.png':`/images/home/${n}.jpg`;
const clothing=[['coverall','FR coverall','Flame-resistant positioning for oil & gas and high-risk industrial environments.','FR workwear','#9cff00'],['shirt','T-shirts + winterwear','High-visibility daily wear for logistics, supervisors and field teams.','Daily workwear','#9cff00'],['uniform','Designer jacket + trouser','Structured workwear sets with a stronger site-ready appearance.','Heavy duty sets','#9cff00'],['vest','Safety vest','High-visibility PPE for logistics, construction and access control teams.','Visibility range','#9cff00']];
function Button({children,to='/collections',secondary=false}){return <Link className={`ph-button ${secondary?'ph-secondary':''}`} to={to}>{children}</Link>}
function Heading({eyebrow,children,description}){return <div className="ph-heading"><div><span className="ph-eyebrow">{eyebrow}</span><h2>{children}</h2></div><p>{description}</p></div>}
function Ranges({items,numbered=false}){return <div className={`ph-ranges ${numbered?'':'ph-workwear-ranges'}`}>{items.map(([im,title,desc,label,color],i)=><article className="ph-range" key={im} style={{'--accent':color}}><div className="ph-range-image"><img src={!numbered&&im==='coverall'?'/images/home/workwear-coverall-original.png':art(im)} alt={title} loading="lazy"/>{numbered&&<span className="ph-number">0{i+1}</span>}</div><div className="ph-range-copy">{!numbered&&<span className="ph-eyebrow">{label}</span>}<h3>{title}</h3><p>{desc}</p><Link to={numbered && im === 'esd' ? '/collections?category=esd' : numbered ? '/collections?category=safety-shoes' : im === 'vest' ? '/collections?category=ppe' : '/collections?category=work-shoes'}>{numbered?label:'View range'} <ArrowRight size={12}/></Link></div></article>)}</div>}
function Banner({t,red=false,bulk=false}) {
 const variant = red ? 'red' : bulk ? 'bulk' : 'green';
 return <section className={`ph-original-banner ph-original-banner-${variant}`} aria-label={bulk?'Bulk orders and distributor enquiries':'Safety footwear collection'}>
  {/* Green and bulk use "-clean" copies of the artwork with the drawn buttons painted out; real buttons sit on top. */}
  <img className="ph-original-banner-art" src={`/images/home/banner-${variant}-${red ? 'original' : 'clean'}.png`} alt="" loading="lazy" />
  {red ? <div className="ph-red-banner-content"><h2>{richText(t.redTitle)}</h2><Link to="/collections" className="ph-red-banner-button">{t.redButton} <ArrowRight size={22}/></Link></div> : <>
   <h2 className="ph-banner-accessible">{bulk?'Make safety easy to buy.':'One brand. Multiple buyer missions.'}</h2>
   {bulk ? <div className="ph-banner-actions ph-banner-actions-bulk"><Link className="ph-banner-cta" to="/contact-us">{t.bulkPrimary}</Link><Link className="ph-banner-cta ph-banner-cta-secondary" to="/collections">{t.bulkSecondary}</Link></div> : <div className="ph-banner-actions ph-banner-actions-green"><Link className="ph-banner-cta" to="/collections">{t.greenButton} <ArrowRight size={16}/></Link></div>}
  </>}
 </section>;
}
export default function Home2(){
 const {banners} = useBanner();
 const t = useHomeContent();
 const {slots, rangeProductIds} = useHomeCategories();
 // For a swapped category, wording the admin has not rewritten comes from the category itself.
 const text = (slot, field, own) => (slot.replaced && t[`${slot.key}${field}`] === HOME_DEFAULTS[`${slot.key}${field}`] ? own : t[`${slot.key}${field}`]);
 const section = i => {
  const slot = slots[i];
  return {category: slot.category, productIds: slot.productIds, eyebrow: slot.fallbackName, accent: '#9cff00',
   description: text(slot, 'Description', slot.category?.description || ''), shopLabel: text(slot, 'Button', `Shop ${slot.category?.name}`)};
 };
 return <main className="pitbull-home ph-home" id="home">
 <section className="ph-hero"><video autoPlay muted loop playsInline preload="metadata" poster={art('hero')} aria-label="PITBULL safety footwear"><source src="/videos/pitbull-footage-hero.mp4" type="video/mp4"/></video><div className="ph-hero-shade"/><div className="ph-hero-bottom"><motion.div className="ph-hero-copy" variants={heroStagger} initial="hidden" animate="visible"><motion.h1 variants={heroItem}>{richText(t.heroTitle)}</motion.h1><motion.p variants={heroItem}>{t.heroText}</motion.p><motion.div className="ph-actions" variants={heroItem}><Button>{t.heroPrimary} <ArrowRight size={15}/></Button><Button to="/contact-us" secondary>{t.heroSecondary}</Button></motion.div></motion.div><motion.div className="ph-stats" variants={statsStagger} initial="hidden" animate="visible">{[1,2,3].map(n=><motion.div key={n} variants={heroItem} whileHover={{y:-4}}><strong>{t[`stat${n}Value`]}</strong><span>{t[`stat${n}Label`]}</span></motion.div>)}</motion.div></div></section>
 <div className="ph-strip">{[1,2,3].map(n=><Link to="/collections" key={n}><strong>{t[`strip${n}Title`]}</strong><span>{t[`strip${n}Text`]}</span></Link>)}</div>
 <HomePromotions/>
 <section className="ph-section ph-categories"><Heading eyebrow={t.categoriesEyebrow} description={t.categoriesText}>{richText(t.categoriesTitle)}</Heading><Link className="ph-view-all" to="/collections">{t.categoriesButton} →</Link><div className="ph-category-cards">{slots.map(slot=>{
  const title=slot.category?.name||slot.fallbackName;
  const image=slot.replaced&&slot.category.imgURL?getImageUrl(slot.category.imgURL,URL):art(slot.image);
  return <Link className="ph-category-card" to={slot.link} key={slot.key} style={{'--accent':'#9cff00'}}><div className="ph-category-card-image"><img src={image} alt={title} loading="lazy"/></div><div className="ph-category-card-copy"><h3>{title}</h3><p>{text(slot,'Tagline',slot.category?.description||'')}</p><span className="ph-category-card-link">Shop now <ArrowRight size={13}/></span></div></Link>;
 })}</div></section>
 <HomeBanner banner={banners.banner1}/>
 <Banner t={t}/>
 <HomeCategorySection {...section(0)}/>
 <HomeCategorySection {...section(1)}/>
 <HomeBanner banner={banners.banner2}/>
 <Banner t={t} red/>
 <HomeCategorySection {...section(2)}/>
 <HomeCategorySection {...section(3)}/>
 <section className="ph-section ph-safety"><Heading eyebrow={t.safetyEyebrow} description={t.safetyText}>{richText(t.safetyTitle)}</Heading><video autoPlay muted loop playsInline preload="metadata" poster={poster} aria-label="PITBULL safety system in action"><source src="/videos/pitbull-footage-hero.mp4" type="video/mp4"/></video></section>
 {/* Temporarily hidden: only shoes are sold for now. Uncomment to restore the work wear + PPE section.
 <section className="ph-section"><Heading eyebrow="Work wear + PPE ecosystem" description="The brand can sell a full worksite ecosystem: footwear, FR coveralls, designer uniforms, jackets, trousers and safety vests.">Not only shoes, a<br/>complete safety identity.</Heading><Ranges items={clothing}/></section>
 */}
 <section className="ph-section ph-products"><Heading eyebrow={t.rangeEyebrow} description={t.rangeText}>{richText(t.rangeTitle)}</Heading><HomeProducts buttonLabel={t.rangeButton} productIds={rangeProductIds}/></section>
 <Banner t={t} bulk/>
 <HomeBanner banner={banners.banner3}/>
 <HomeReviews content={t}/>
 <BackToTop/>
 <a className="ph-whatsapp" href={whatsappUrl} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"><FaWhatsapp size={25}/></a>
 </main>;
}
