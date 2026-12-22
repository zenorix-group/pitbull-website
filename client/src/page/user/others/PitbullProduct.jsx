import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Link,useLocation,useNavigate,useParams} from 'react-router-dom';
import {rewrittenPaths,categoryPath} from '@/lib/slug';
import {resolveColour} from '@/lib/colours';
import {useDispatch,useSelector} from 'react-redux';
import axios from 'axios';
import toast from 'react-hot-toast';
import {URL} from '@/Common/api';
import {getImageUrl} from '@/Common/functions';
import {addToWishlist,deleteOneProductFromWishlist,getWishlist} from '@/redux/actions/user/wishlistActions';
import {getCart} from '@/redux/actions/user/cartActions';
import {getPreviewProduct} from './preview-products';
import {addPreviewCartItem} from '@/Common/preview-cart';
import {useProductHead} from '@/components/StorefrontHead';
import {trackViewItem,trackAddToCart,trackAddToWishlist} from '@/lib/analytics';
import {sentenceCase,titleCase} from '@/lib/textCase';
import {money} from '../components/checkout-reference';
import PbdHeader from '@/components/pbd/PbdHeader';
import PbdFooter,{PbdFloating} from '@/components/pbd/PbdFooter';
import Icon from '@/components/pbd/PbdIcon';
import './home-v2.css';
import './home-v2-extra.css';
import './about-v2.css';
import './product-v2.css';

// Markup, classes and copy follow the design reference pages/product.html.
const HIGHLIGHT_ICONS=['impact','penetration','esd','shoe'];
const formatPrice=(value,currency)=>new Intl.NumberFormat(currency==='EUR'?'en-IE':'en-IE',{style:'currency',currency}).format(value).replace('EUR','€');
function Shell({children}){return <div className="pbd pbd-page"><PbdHeader/>{children}<PbdFooter/><PbdFloating/></div>}

// Slugs already matched to their product, so rewriting the address does not reload the page.
const knownSlugs=new Map();

export default function PitbullProduct(){
 const { id: key } = useParams();
 const navigate=useNavigate();const location=useLocation();
 const direct=/^[a-f\d]{24}$/i.test(key)||!!getPreviewProduct(key);
 const [found,setFound]=useState(null);
 const id=direct?key:knownSlugs.get(key)||(found?.key===key?found.id:null);
 useEffect(()=>{
  if(getPreviewProduct(key))return;
  const controller=new AbortController();
  axios.get(`${URL}/public/product-slug/${encodeURIComponent(key)}`,{timeout:7000,signal:controller.signal}).then(({data})=>{
   if(controller.signal.aborted)return;
   knownSlugs.set(data.slug,data.id);
   setFound({key,id:data.id,slug:data.slug});
   if(data.slug!==key){
    const path=`/product/${data.slug}`;
    rewrittenPaths.add(path);
    navigate(`${path}${location.search}${location.hash}`,{replace:true,state:location.state});
   }
  // An unknown address falls through to the product page, which reports it as unavailable.
  }).catch(()=>{if(!controller.signal.aborted)setFound({key,id:key});});
  return ()=>controller.abort();
 },[key]);
 if(!id)return <Shell><main id="main" className="pdp-state" role="status"><div className="wrap"><h1>Loading product…</h1></div></main></Shell>;
 const slug=knownSlugs.get(key)===id?key:found?.id===id?found.slug:undefined;
 return <ProductPage key={id} id={id} slug={slug} />;
}

// Related products, as the reference's model cards.
function RelatedProducts({current,category}){
 const dispatch=useDispatch();
 const [items,setItems]=useState([]);
 const wishlist=useSelector(state=>state.wishlist?.wishlist||[]);
 useEffect(()=>{
  const controller=new AbortController();
  axios.post(`${URL}/public/product-discovery`,{viewed:[],current},{signal:controller.signal,timeout:6000})
   .then(({data})=>{if(!controller.signal.aborted)setItems((data.related||[]).slice(0,4));}).catch(()=>{});
  return ()=>controller.abort();
 },[current]);
 async function toggle(product,saved){
  try{await dispatch(saved?deleteOneProductFromWishlist(product._id):addToWishlist({product})).unwrap();if(!saved)trackAddToWishlist(product);dispatch(getWishlist());}
  catch{toast.error('Could not update your wishlist.');}
 }
 if(!items.length)return null;
 return <section className="pdp-related" id="featured-models" aria-labelledby="related-title">
  <div className="section-head"><div><div className="eyebrow">Explore the collection</div><h2 id="related-title">Related products<span className="accent">.</span></h2></div>
   {category?.name&&<Link className="textlink" to={categoryPath(category)}>View collection <Icon name="arrow" action/></Link>}</div>
  <div className="model-grid">{items.map(item=>{
   const saved=wishlist.some(entry=>(entry?.product?._id||entry?.product)===item._id);
   const badges=Array.isArray(item.safetyBadges)?item.safetyBadges:[];
   return <article className="model-card" key={item._id}>
    <div className="model-photo">
     <Link className="model-image" to={`/product/${item._id}`} aria-label={`View ${item.name}`}>{item.imageURL&&<img src={getImageUrl(item.imageURL,URL)} alt={item.name} loading="lazy" width="800" height="800"/>}</Link>
     <button className="model-wish" type="button" aria-pressed={saved} aria-label={`${saved?'Remove from':'Add to'} wishlist: ${item.name}`} onClick={()=>toggle(item,saved)}><Icon name="heart"/></button>
    </div>
    <div className="model-body">
     <h3>{item.name}</h3>
     {item.description&&<p className="model-description">{sentenceCase(item.description)}</p>}
     {badges.length>0&&<div className="model-marks" aria-label="Safety markings">{badges.map(code=><span className="model-mark" key={code}>{code}</span>)}</div>}
     <strong className="model-price">{item.price!=null?money(item.price,item.currency||'EUR'):'Request price'}</strong>
     <Link className="btn ghost" to={`/product/${item._id}`}>View Product<Icon name="arrow" action/></Link>
    </div>
   </article>;
  })}</div>
 </section>;
}

function ProductPage({ id, slug }){
 const navigate=useNavigate();const dispatch=useDispatch();
 const previewProduct=getPreviewProduct(id);const preview=!!previewProduct;
 const [product,setProduct]=useState(preview?previewProduct:null);
 const [loadState,setLoadState]=useState(preview?'ready':'loading');
 const [imageIndex,setImageIndex]=useState(0);const [colour,setColour]=useState(0);const [size,setSize]=useState('');const [quantity,setQuantity]=useState(1);
 const [attributes,setAttributes]=useState({});const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState('Select your size to continue.');
 const [savedPreview,setSavedPreview]=useState(()=>{
  try{
   const items=JSON.parse(sessionStorage.getItem('pitbull_preview_wishlist')||'[]');
   return Array.isArray(items)&&items.some(item=>(item?.product?._id||item?.product)===id);
  }catch{return false;}
 });
 const wishlist=useSelector(state=>state.wishlist?.wishlist||[]);const user=null; // Guest-only store: the cart is kept in this browser.
 const cartItems=useSelector(state=>state.cart?.cart||[]);
 const sizeRef=useRef(null),frameRef=useRef(null),lensRef=useRef(null),photoRef=useRef(null);
 const lensPinned=useRef(false);
 useEffect(()=>{
  window.scrollTo(0,0);
  if(preview){return;}
  const controller=new AbortController();
  axios.get(`${URL}/user/product/${id}`,{timeout:7000,signal:controller.signal,withCredentials:true}).then(({data})=>{
   if(!data.product)throw new Error('Product not found');
   if(controller.signal.aborted)return;
   trackViewItem(data.product);
   setProduct({...data.product,badges:data.product.safetyBadges?.length?data.product.safetyBadges:(data.product.badges||[])});setLoadState('ready');dispatch(getWishlist());
  }).catch(error=>{if(!controller.signal.aborted)setLoadState(error.response?.status===404?'missing':'error');});
  return ()=>controller.abort();
 },[id,preview,dispatch]);
 const groups=useMemo(()=>{
  const map={};for(const a of product?.attributes||[]){const optionName=String(a.name||'').trim();const optionAttribute=/^(?:colou?r|size|sizes)$/i.test(optionName);const values=/^colou?r$/i.test(optionName)?String(a.value||'').split(/[,\.]/).map(value=>value.trim()).filter(Boolean):[String(a.value||'').trim()];if(a.name&&a.value&&(optionAttribute||a.quantity===undefined||a.quantity===''||a.quantity>0)){if(!map[a.name])map[a.name]=[];for(const value of values){if(value&&!map[a.name].includes(value))map[a.name].push(value);}}}return map;
 },[product]);
 const sizeKey=Object.keys(groups).find(k=>/size|\beu\b/i.test(k));const colourKey=Object.keys(groups).find(k=>/colou?r/i.test(k));
 const sizeOptions=preview?product?.sizes||[]:(sizeKey?groups[sizeKey]:[]);
 // Sizes the admin tracks stock for and that have none left cannot be chosen.
 const soldOutSizes=new Set((product?.attributes||[]).filter(x=>/^sizes?$/i.test(String(x.name||"").trim())&&x.quantity!==null&&x.quantity!==undefined&&x.quantity!==""&&Number(x.quantity)<1).map(x=>String(x.value).trim()));
 const colourOptions=preview?product?.colours||[]:(colourKey?groups[colourKey].map(c=>[c,resolveColour(c,(product?.attributes||[]).find(a=>a.name===colourKey&&String(a.value).trim()===c&&a.hex)?.hex)]):[]);
 const selectedOptions={...attributes,...(sizeKey&&size?{[sizeKey]:size}:{}),...(colourKey&&colourOptions[colour]?{[colourKey]:colourOptions[colour][0]}:{})};
 const stock=preview?99:Number(product?.stockQuantity??0);
 const variantStock=(product?.attributes||[]).filter(a=>selectedOptions[a.name]===String(a.value)&&!(/^(?:colou?r|size|sizes)$/i.test(String(a.name||'').trim()))&&a.quantity!==''&&Number.isFinite(Number(a.quantity))).map(a=>Number(a.quantity));
 const maxQuantity=preview?99:Math.min(stock,...variantStock);
 const saved=preview?savedPreview:wishlist.some(item=>(item.product?._id||item.product)===id);
 const images=preview?product?.images||[]:[product?.imageURL,...(product?.moreImageURL||[])].filter(Boolean).map(img=>getImageUrl(img,URL));
 const currentImage=images[imageIndex]||images[0];
 const price=Number(product?.price);const hasPrice=product?.price!==null&&product?.price!==undefined&&Number.isFinite(price);const currency=product?.currency||(preview?'EUR':'EUR');
 useProductHead({id,slug,product,preview,loadState,image:images[0],currency});
 const safetyBadges=preview?(product?.badges||[]):(product?.safetyBadges?.length?product.safetyBadges:(product?.badges||[]));
 const technicalOverview=product?.technicalOverview||{};
 const categoryName=product?.category?.name?titleCase(product.category.name):'Safety footwear';
 const mrp=Number(product?.markup);const showMrp=hasPrice&&Number.isFinite(mrp)&&mrp>price;
 const highlights=(Array.isArray(product?.featurePoints)?product.featurePoints:[]).filter(point=>point?.title||point?.value).slice(0,4);
 const features=(Array.isArray(product?.features)?product.features:[]).filter(Boolean);
 const extraSpecs=preview?(product?.specs||[]):(product?.attributes||[]).filter(a=>a.name&&a.value&&!/^(?:colou?r|size|sizes)$/i.test(String(a.name).trim())).map(a=>[a.name,String(a.value)]);
 const specRows=[
  ['Collection',categoryName],['Model / SKU',product?.sku||product?.code||''],
  ['Certification standard',technicalOverview.safetyStandard],['Safety classification',safetyBadges.join(' · ')],
  ['Toe cap',technicalOverview.toeProtection],['Midsole protection',technicalOverview.midsole],['Construction',technicalOverview.construction],
  ['Outsole material',technicalOverview.outsole],['Reference weight',technicalOverview.referenceWeight],
  ['Colour',colourOptions.map(c=>c[0]).join(', ')],...extraSpecs,
 ].filter(([,value])=>value);
 const application=Array.isArray(product?.application)?product.application:[];
 const industries=Array.isArray(product?.industries)?product.industries:[];
 const faqs=(Array.isArray(product?.faqs)?product.faqs:[]).filter(faq=>faq?.question&&faq?.answer);
 const sizeRange=technicalOverview.sizeRange||(sizeOptions.length?sizeOptions.join(', '):'');
 const cartCount=cartItems.reduce((sum,item)=>sum+Number(item.quantity||0),0);

 function validate(){
  const fail=message=>{toast.error(message);setStatus(message);return false;};
  if(sizeOptions.length&&!size)return fail('Please select an EU size first.');
  for(const key of Object.keys(groups)){if(!selectedOptions[key])return fail(`Please select ${key.toLowerCase()}.`);}
  if(maxQuantity<1)return fail('This selection is out of stock.');
  if(quantity>maxQuantity)return fail(`Only ${maxQuantity} available for this selection.`);
  return true;
 }
 async function addToCart(checkout=false){
  if(preview){
   if(!validate())return;
   if(!checkout){addPreviewCartItem(product,quantity,{Size:size,Colour:colourOptions[colour]?.[0]||''});navigate('/cart?preview=1');return;}
   const query=new URLSearchParams({preview:'1',product:id,size,quantity:String(quantity),colour:colourOptions[colour]?.[0]||''});
   navigate(`/checkout?${query.toString()}`);return;
  }
  if(!validate())return;setBusy(true);
  try{
   if(!user){const raw=JSON.parse(localStorage.getItem('guest_cart')||'[]');const cart=Array.isArray(raw)?raw:[];const signature=o=>JSON.stringify(Object.entries(o||{}).sort());const existing=cart.find(item=>(item.product?._id||item.product)===id&&signature(item.attributes)===signature(selectedOptions));if(existing){if(existing.quantity+quantity>maxQuantity)throw new Error('Your cart quantity exceeds available stock.');existing.quantity+=quantity;}else cart.push({product,quantity,attributes:selectedOptions});localStorage.setItem('guest_cart',JSON.stringify(cart));window.dispatchEvent(new Event('guest_cart_updated'));}
   else await axios.post(`${URL}/user/cart`,{product:id,quantity,attributes:selectedOptions},{withCredentials:true,timeout:7000});
   trackAddToCart(product,quantity);
   dispatch(getCart());if(checkout)navigate('/checkout');else{toast.success('Added to cart.');setStatus('Added to your bag.');}
  }catch(error){toast.error(error.response?.data?.error||error.message||'Could not add this item to your cart.');}finally{setBusy(false);}
 }
 async function toggleSaved(){
  if(preview){
   try{
    const raw=sessionStorage.getItem('pitbull_preview_wishlist');
    const items=raw?JSON.parse(raw):[];
    const exists=items.some(item=>(item?.product?._id||item?.product)===id);
    const next=exists?items.filter(item=>(item?.product?._id||item?.product)!==id):[...items,{product:{...product,_id:id,imageURL:product.images?.[0]}}];
    sessionStorage.setItem('pitbull_preview_wishlist',JSON.stringify(next));
    setSavedPreview(!exists);
    toast.success(exists?'Removed from wishlist':'Added to wishlist');
   }catch{toast.error('Could not update your wishlist.');}
   return;
  }
  setBusy(true);try{await dispatch(saved?deleteOneProductFromWishlist(id):addToWishlist({product})).unwrap();if(!saved)trackAddToWishlist(product);dispatch(getWishlist());setStatus(saved?'Removed from your wishlist.':'Saved to your wishlist.');}catch{toast.error('Could not update your wishlist.');}finally{setBusy(false);}
 }

 // Magnifier lens over the main photo (as in the reference).
 function hideLens(){lensPinned.current=false;const frame=frameRef.current;if(frame){frame.classList.remove('lens-active');frame.setAttribute('aria-pressed','false');}}
 function moveLens(cx,cy){
  const frame=frameRef.current,lens=lensRef.current,image=photoRef.current;
  if(!frame||!lens||!image||!image.complete||!image.naturalWidth)return;
  const r=frame.getBoundingClientRect(),w=frame.clientWidth,h=frame.clientHeight;if(!w||!h)return;
  const x=Math.max(0,Math.min(w,cx-r.left-frame.clientLeft)),y=Math.max(0,Math.min(h,cy-r.top-frame.clientTop));
  const diam=Math.min(128,Math.floor(w*.26)),z=2.35,scale=Math.min(w/image.naturalWidth,h/image.naturalHeight);
  const iw=image.naturalWidth*scale,ih=image.naturalHeight*scale,ox=(w-iw)/2,oy=(h-ih)/2;
  const lx=Math.max(diam/2,Math.min(w-diam/2,x)),ly=Math.max(diam/2,Math.min(h-diam/2,y));
  Object.assign(lens.style,{width:`${diam}px`,height:`${diam}px`,left:`${lx-diam/2}px`,top:`${ly-diam/2}px`,
   backgroundImage:`url("${image.currentSrc||image.src}")`,backgroundSize:`${iw*z}px ${ih*z}px`,
   backgroundPosition:`${diam/2-(x-ox)*z}px ${diam/2-(y-oy)*z}px`});
  frame.classList.add('lens-active');frame.setAttribute('aria-pressed','true');
 }
 useEffect(()=>{
  const away=event=>{if(frameRef.current&&!frameRef.current.contains(event.target))hideLens();};
  document.addEventListener('pointerdown',away);window.addEventListener('resize',hideLens);
  return ()=>{document.removeEventListener('pointerdown',away);window.removeEventListener('resize',hideLens);};
 },[]);
 useEffect(hideLens,[imageIndex]);

const closeOnBackdrop=ref=>event=>{if(event.target===ref.current)ref.current.close();};

 if(loadState==='loading')return <Shell><main id="main" className="pdp-state" aria-live="polite"><div className="wrap"><h1>Loading product…</h1><p>Getting product details and available options.</p></div></main></Shell>;
 if(loadState==='error'||loadState==='missing'||!product)return <Shell><main id="main" className="pdp-state"><div className="wrap"><h1>Product unavailable</h1><p>We couldn’t load this product. Please try again or explore the collection.</p><Link className="btn primary" to="/collections">Back to shop<Icon name="arrow" action/></Link></div></main></Shell>;

 return <Shell>
  <main id="main"><div className="pdp wrap">
   <nav className="pdp-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/collections">Shop</Link><span>/</span>
    {product.category?.name&&<><Link to={categoryPath(product.category)}>{categoryName}</Link><span>/</span></>}
    <span aria-current="page">{product.sku||product.name}</span></nav>

   <section className="pdp-main" aria-label="Product overview">
    <div className="pdp-visual">
     <button ref={frameRef} type="button" className="pdp-image" aria-label="Magnify product image" aria-pressed="false" disabled={!currentImage}
      onPointerMove={e=>{if(e.pointerType==='mouse'||e.pointerType==='pen'||lensPinned.current)moveLens(e.clientX,e.clientY);}}
      onPointerLeave={e=>{if(e.pointerType!=='touch')hideLens();}}
      onClick={e=>{if(e.pointerType==='mouse'&&e.detail!==0){moveLens(e.clientX,e.clientY);return;}if(lensPinned.current){hideLens();return;}lensPinned.current=true;const r=e.currentTarget.getBoundingClientRect();moveLens(e.detail?e.clientX:r.left+r.width/2,e.detail?e.clientY:r.top+r.height/2);}}
      onKeyDown={e=>{if(e.key==='Escape')hideLens();}} onBlur={hideLens}>
      {currentImage?<img key={currentImage} ref={photoRef} src={currentImage} alt={`${product.name}${images.length>1?`, view ${imageIndex+1}`:''}`} width="800" height="800"/>:<span className="pdp-photo-note">No product image available</span>}
      <span className="pdp-zoom"><Icon name="search"/></span><span className="pdp-lens" ref={lensRef} aria-hidden="true"/>
     </button>
     <div className="pdp-gallerybar">
      {images.map((img,i)=><button key={`${img}-${i}`} type="button" className="pdp-thumb" aria-label={`Show product photograph ${i+1}`} aria-pressed={imageIndex===i} onClick={()=>setImageIndex(i)}><img src={img} alt="" width="74" height="74"/></button>)}
      <p>{images.length>1?'Product gallery':'Product photograph'}</p>
     </div>
    </div>

    <div className="pdp-info">
     <div className="eyebrow">{categoryName}</div>
     <h1>{String(product.name).replace(/\.$/,"")}<span className="accent">.</span></h1>
     {product.sku&&<p className="pdp-sku">SKU: {product.sku}</p>}
     {safetyBadges.length>0&&<><div className="pdp-tags" aria-label="Safety markings">{safetyBadges.map(badge=><span className="pdp-tag" key={badge}>{badge}</span>)}</div><p className="pdp-mark-note">Manufacturer markings</p></>}
     {product.description&&<p className="pdp-lead">{product.description}</p>}
     <div className="pdp-price-row">
      <strong className="pdp-price">{hasPrice?formatPrice(price*quantity,currency):'Request price'}</strong>
      {showMrp&&<span className="pdp-mrp">{formatPrice(mrp,currency)}</span>}
      {showMrp&&<span className="pdp-off">{Math.round((1-price/mrp)*100)}% off</span>}
      {hasPrice&&quantity>1&&<span className="pdp-small">{formatPrice(price,currency)} each</span>}
     </div>

     {colourOptions.length>0&&<div className="pdp-choice">
      <strong>Colour</strong>
      <div className="pdp-colour"><span className="pdp-colour-name">{colourOptions[colour]?.[0]}</span></div>
      <div className="pdp-swatches" role="group" aria-label="Colour">{colourOptions.map(([name,hex],i)=><button key={name} type="button" className="pdp-swatch" style={{'--swatch':hex}} title={name} aria-label={name} aria-pressed={colour===i} onClick={()=>{setColour(i);setQuantity(1);}}/>)}</div>
     </div>}

     {sizeOptions.length>0&&<div className="pdp-choice">
      <div className="pdp-labelrow"><strong>Select EU size</strong><button className="pdp-link" type="button" onClick={()=>sizeRef.current.showModal()}><Icon name="ruler"/> Size guide</button></div>
      <div className="pdp-sizes">{sizeOptions.map(s=><button key={s} type="button" className="pdp-size" disabled={soldOutSizes.has(s)} title={soldOutSizes.has(s)?"Sold out":undefined} aria-pressed={size===s} onClick={()=>{setSize(s);setQuantity(1);setStatus(`EU ${s} selected`);}}>{s}</button>)}</div>
      <p className="pdp-variants-note">{stock<1&&!preview?'Out of stock.':size?`EU ${size} selected.`:'Select your size.'}</p>
     </div>}

     {Object.entries(groups).filter(([key])=>key!==sizeKey&&key!==colourKey).map(([key,values])=><div className="pdp-choice" key={key}>
      <strong>{key}</strong>
      <select aria-label={key} value={attributes[key]||''} onChange={e=>{setAttributes(a=>({...a,[key]:e.target.value}));setQuantity(1);}}><option value="">Select {key}</option>{values.map(value=><option key={value}>{value}</option>)}</select>
     </div>)}

     <div className="pdp-buy">
      <div className="pdp-qty" aria-label="Quantity">
       <button type="button" aria-label="Decrease quantity" disabled={quantity<=1} onClick={()=>setQuantity(q=>Math.max(1,q-1))}><Icon name="minus"/></button>
       <output aria-live="polite">{quantity}</output>
       <button type="button" aria-label="Increase quantity" disabled={quantity>=maxQuantity} onClick={()=>setQuantity(q=>Math.min(maxQuantity,q+1))}><Icon name="plus"/></button>
      </div>
      <button className="btn primary" type="button" disabled={busy||(!preview&&stock<1)} onClick={()=>addToCart(false)}><Icon name="bag"/> {busy?'Please wait…':!preview&&stock<1?'Out of stock':'Add to Bag'} <span className="arrow">→</span></button>
      <button className="icon-btn" type="button" aria-label={saved?'Remove from wishlist':'Save product to wishlist'} aria-pressed={saved} disabled={busy} onClick={toggleSaved}><Icon name="heart"/></button>
     </div>
     <p className="pdp-status" role="status">{status}</p>
     <div className="pdp-support">
      <Link to="/return-policy#shipping"><Icon name="truck"/> Shipping &amp; returns</Link>
      <Link to={`/contact-us?product=${encodeURIComponent(product.name)}`}><Icon name="headset"/> Product assistance</Link>
      <button className="pdp-link" type="button" disabled={busy||(!preview&&stock<1)} onClick={()=>addToCart(true)}><Icon name="arrow"/> Buy now</button>
      <Link className="pdp-link" to="/cart"><Icon name="bag"/> Shopping bag <span className="pdp-bag-count">({cartCount})</span></Link>
     </div>
    </div>
   </section>

   {highlights.length>0&&<section className="pdp-highlights" aria-label="Key features">{highlights.map((point,i)=><div className="pdp-highlight" key={i}>
    <Icon name={HIGHLIGHT_ICONS[i%HIGHLIGHT_ICONS.length]} action/><div><strong>{point.title||point.value}</strong>{point.title&&point.value&&<span>{point.value}</span>}</div></div>)}</section>}

   <section className="pdp-detail" aria-labelledby="pdp-detail-title">
    <div className="pdp-detail-head"><div><div className="eyebrow">Product information</div><h2 id="pdp-detail-title">Product details<span className="accent">.</span></h2></div>
     <p>Key specifications at a glance. Full features and source documentation below.</p></div>
    <div className="pdp-panels">
     <details className="pdp-panel" open><summary><Icon name="document"/> Technical specifications</summary><div className="pdp-panel-content">
      {specRows.length>0?<dl className="pdp-specs">{specRows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>:<p>Technical specifications are being verified for this model.</p>}</div></details>
     <details className="pdp-panel"><summary><Icon name="shield"/> All safety &amp; construction features{features.length>0&&<span className="pdp-feature-count">{features.length} features</span>}</summary>
      <div className="pdp-panel-content">{features.length>0?<div className="pdp-feature-group"><ul>{features.map((item,i)=><li key={i}>{item}</li>)}</ul></div>:<p>{product.longDescription||product.description||'Feature details are being verified for this model.'}</p>}</div></details>
     <details className="pdp-panel"><summary><Icon name="building"/> Industry &amp; application</summary><div className="pdp-panel-content">
      {industries.length>0&&<><h3 className="pdp-subheading">Industries</h3><div className="pdp-tags">{industries.map(v=><span className="pdp-tag" key={v}>{v}</span>)}</div></>}
      {application.length>0&&<><h3 className="pdp-subheading">Environments</h3><div className="pdp-tags">{application.map(v=><span className="pdp-tag" key={v}>{v}</span>)}</div></>}
      <p>{industries.length||application.length?'Always confirm the required protection against your workplace risk assessment.':'Industry suitability has not yet been verified for this model. Confirm the required protection with PITBULL and your workplace risk assessment.'}</p></div></details>
     <details className="pdp-panel"><summary><Icon name="ruler"/> Size &amp; fit</summary><div className="pdp-panel-content">
      <dl className="pdp-specs"><div><dt>EU size range</dt><dd>{sizeRange||'To be confirmed'}</dd></div><div><dt>Availability</dt><dd>{!preview&&stock<1?'Out of stock':'In stock'}</dd></div></dl>
      <button className="pdp-link" type="button" onClick={()=>sizeRef.current.showModal()}><Icon name="ruler"/> Size guide</button></div></details>
     <details className="pdp-panel"><summary><Icon name="document"/> Datasheets &amp; conformity</summary><div className="pdp-panel-content">
      <p>Technical datasheet and declaration of conformity are available on request. Contact PITBULL for documentation.</p>
      {faqs.map((faq,i)=><React.Fragment key={i}><h3 className="pdp-subheading">{faq.question}</h3><p>{faq.answer}</p></React.Fragment>)}</div></details>
    </div>
   </section>

   <RelatedProducts current={preview?undefined:product._id} category={product.category}/>

   <section className="pdp-bulk" aria-labelledby="pdp-bulk-title"><div className="pdp-bulk-inner">
    <div className="pdp-bulk-copy"><Icon name="box" action/><div><h3 id="pdp-bulk-title">Buying for your team?</h3><p>Contact us for bulk orders, corporate pricing and distributor enquiries.</p></div></div>
    <Link className="btn ghost" to={`/contact-us?enquiry=bulk&product=${encodeURIComponent(product.name)}`}>Request Bulk Quote<Icon name="arrow" action/></Link>
   </div></section>
  </div></main>

  <dialog ref={sizeRef} className="pdp-modal" onClick={closeOnBackdrop(sizeRef)}>
   <div className="pdp-modal-head"><h2>Size &amp; fit guide</h2><button className="icon-btn" type="button" aria-label="Close size guide" onClick={()=>sizeRef.current.close()}><Icon name="close"/></button></div>
   {sizeOptions.length>0&&<p>Available EU sizes: {sizeOptions.join(', ')}.</p>}
   <p>Fit can vary by model. For precise measurements and sizing advice, contact our team before ordering.</p>
   <Link className="btn ghost" to="/contact-us" onClick={()=>sizeRef.current.close()}>Contact us <Icon name="arrow" action/></Link>
  </dialog>
 </Shell>;
}
