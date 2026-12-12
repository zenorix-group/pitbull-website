import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Link,useLocation,useNavigate,useParams} from 'react-router-dom';
import {rewrittenPaths} from '@/lib/slug';
import {useDispatch,useSelector} from 'react-redux';
import axios from 'axios';
import toast from 'react-hot-toast';
import {ArrowRight,ArrowUpRight,Heart,ShoppingBag,Minus,Plus,BadgeCheck,Zap,CalendarDays,SquarePen,X,ChevronDown} from 'lucide-react';
import {URL} from '@/Common/api';
import {getImageUrl} from '@/Common/functions';
import {addToWishlist,deleteOneProductFromWishlist,getWishlist} from '@/redux/actions/user/wishlistActions';
import {getCart} from '@/redux/actions/user/cartActions';
import {featureCards,referenceProduct,exampleReviews,relatedReference} from './product-reference';
import {getPreviewProduct,previewProductPath} from './preview-products';
import {addPreviewCartItem} from '@/Common/preview-cart';
import {useProductHead} from '@/components/StorefrontHead';
import ProductDiscovery from './ProductDiscovery';
import { trackViewItem, trackAddToCart, trackAddToWishlist } from '@/lib/analytics';
import { cornerColor } from './HomeStorefront';
import './pitbull-product.css';
import './product-refinements.css';


function Stars({rating}){return <span className="pd-stars" aria-label={`${rating} out of 5 stars`}>{Array.from({length:5},(_,i)=>i<Math.round(rating)?'★':'☆').join('')}</span>}
const formatPrice=(value,currency)=>new Intl.NumberFormat(currency==='EUR'?'en-IE':'en-AE',{style:'currency',currency}).format(value).replace('AED','⃃');
const reviewsPerPage = 6;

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
 if(!id)return <main className="pd-page pd-state" role="status"><h1>Loading product…</h1></main>;
 const slug=knownSlugs.get(key)===id?key:found?.id===id?found.slug:undefined;
 return <ProductPage key={id} id={id} slug={slug} />;
}

function ProductPage({ id, slug }){
 const navigate=useNavigate();const dispatch=useDispatch();
 const previewProduct=getPreviewProduct(id);const preview=!!previewProduct;const isPB3=previewProduct===referenceProduct;
 const [product,setProduct]=useState(preview?previewProduct:null);
 const [loadState,setLoadState]=useState(preview?'ready':'loading');
 const [reviewData, setReviewData] = useState(null);
 const [reviewPage, setReviewPage] = useState(1);
 const [reviewRefresh, setReviewRefresh] = useState(0);
 const [reviewsError, setReviewsError] = useState(false);
 const [myReview, setMyReview] = useState(null);
 const [reviewFormError, setReviewFormError] = useState("");
 const [imageIndex,setImageIndex]=useState(0);const [colour,setColour]=useState(0);const [size,setSize]=useState(preview?'40':'');const [quantity,setQuantity]=useState(1);
 const [attributes,setAttributes]=useState({});const [busy,setBusy]=useState(false);const [showCompleteSpecs,setShowCompleteSpecs]=useState(false);const [savedPreview,setSavedPreview]=useState(()=>{
  try{
   const items=JSON.parse(sessionStorage.getItem('pitbull_preview_wishlist')||'[]');
   return Array.isArray(items)&&items.some(item=>(item?.product?._id||item?.product)===id);
  }catch{return false;}
 });const [reviewBusy,setReviewBusy]=useState(false);
 const wishlist=useSelector(state=>state.wishlist?.wishlist||[]);const user=useSelector(state=>state.user?.user);
 const zoomRef=useRef(null),sizeRef=useRef(null),reviewRef=useRef(null);
 useEffect(()=>{
  window.scrollTo(0,0);
  if(preview){setSize(previewProduct.sizes.includes('40')?'40':previewProduct.sizes[0]);return;}
  const controller=new AbortController();
  axios.get(`${URL}/user/product/${id}`,{timeout:7000,signal:controller.signal,withCredentials:true}).then(({data})=>{
   if(!data.product)throw new Error('Product not found');
   if(controller.signal.aborted)return;
   trackViewItem(data.product);
   setProduct({...data.product,badges:data.product.safetyBadges?.length?data.product.safetyBadges:(data.product.badges||[])});setLoadState('ready');dispatch(getWishlist());
  }).catch(error=>{if(!controller.signal.aborted)setLoadState(error.response?.status===404?'missing':'error');});
  return ()=>controller.abort();
 },[id,preview,dispatch]);
 useEffect(() => {
  if (preview) return;
  const controller = new AbortController();
  setReviewsError(false);
  axios.get(`${URL}/user/reviews/${id}`, {
   params: { page: reviewPage, limit: reviewsPerPage },
   timeout: 10000, signal: controller.signal, withCredentials: true,
  }).then(({ data }) => setReviewData(data)).catch(() => {
   if (!controller.signal.aborted) setReviewsError(true);
  });
  return () => controller.abort();
 }, [id, preview, reviewPage, reviewRefresh]);
 const groups=useMemo(()=>{
  const map={};for(const a of product?.attributes||[]){const optionName=String(a.name||'').trim();const optionAttribute=/^(?:colou?r|size|sizes)$/i.test(optionName);const values=/^colou?r$/i.test(optionName)?String(a.value||'').split(/[,\.]/).map(value=>value.trim()).filter(Boolean):[String(a.value||'').trim()];if(a.name&&a.value&&(optionAttribute||a.quantity===undefined||a.quantity===''||a.quantity>0)){if(!map[a.name])map[a.name]=[];for(const value of values){if(value&&!map[a.name].includes(value))map[a.name].push(value);}}}return map;
 },[product]);
 const sizeKey=Object.keys(groups).find(k=>/size|\beu\b/i.test(k));const colourKey=Object.keys(groups).find(k=>/colou?r/i.test(k));
 const sizeOptions=preview?product?.sizes||[]:(sizeKey?groups[sizeKey]:[]);
 const colourOptions=preview?product?.colours||[]:(colourKey?groups[colourKey].map(c=>[c,/^#[a-f\d]{3,8}$/i.test(c)?c:({navy:'#203552',blue:'#2563eb',black:'#151919',lime:'#9cff00',green:'#4c7b2a',brown:'#61422c',red:'#b62223',yellow:'#eab308',orange:'#f97316',white:'#f5f5f5',grey:'#7b8178',gray:'#7b8178'}[c.toLowerCase()]||'#5d655c')]):[]);
 const selectedOptions={...attributes,...(sizeKey&&size?{[sizeKey]:size}:{}),...(colourKey&&colourOptions[colour]?{[colourKey]:colourOptions[colour][0]}:{})};
 const stock=preview?99:Number(product?.stockQuantity??0);
 const variantStock=(product?.attributes||[]).filter(a=>selectedOptions[a.name]===String(a.value)&&!(/^(?:colou?r|size|sizes)$/i.test(String(a.name||'').trim()))&&a.quantity!==''&&Number.isFinite(Number(a.quantity))).map(a=>Number(a.quantity));
 const maxQuantity=preview?99:Math.min(stock,...variantStock);
 const saved=preview?savedPreview:wishlist.some(item=>(item.product?._id||item.product)===id);
 const images=preview?product?.images||[]:[product?.imageURL,...(product?.moreImageURL||[])].filter(Boolean).map(img=>getImageUrl(img,URL));
 const currentImage=images[imageIndex]||images[0];
 // The main photo fills the frame; the frame takes the photo's own background colour so there are no boxed edges.
 const [stageColor,setStageColor]=useState(null);
 useEffect(()=>setStageColor(null),[currentImage]);
 // Same for the technical overview photo, whose frame now takes the photo's proportions.
 const [technicalColor,setTechnicalColor]=useState(null);
 const price=Number(product?.price);const hasPrice=product?.price!==null&&product?.price!==undefined&&Number.isFinite(price);const currency=preview?'EUR':product?.currency||'AED';
 useProductHead({id,slug,product,preview,loadState,image:images[0],currency});
 const specs=preview?product?.specs||[]:(product?.attributes||[]).filter(a=>a.name&&a.value).map(a=>[a.name,String(a.value)]);
 const safetyBadges=preview?(product?.badges||[]):(product?.safetyBadges?.length?product.safetyBadges:(product?.badges||[]));
  const technicalOverview=product?.technicalOverview||{};
 const featureList=isPB3?featureCards:[];
 const reviews = isPB3 ? exampleReviews : reviewData?.reviews || [];
 const reviewCount = isPB3 ? 142 : reviewData?.totalReviews ?? product?.numberOfReviews ?? 0;
 const rating = isPB3 ? 4.8 : Number(reviewData?.rating ?? product?.rating ?? 0);
 const reviewPageCount = Math.max(1, Math.ceil(reviewCount / reviewsPerPage));
 const overviewRows=isPB3?[
  ['01','Protection','Composite toe cap + Kevlar penetration barrier'],
  ['02','Comfort','3D Air Mesh lining + memory foam footbed'],
  ['03','Durability','Abrasion-resistant PU + nitrile outsole'],
 ]:(Array.isArray(product?.featurePoints)?product.featurePoints:[]).filter(point=>point?.title||point?.value).slice(0,3).map((point,index)=>[
   String(index+1).padStart(2,'0'), point.title || `Feature ${index+1}`, point.value || 'See product details'
 ]);
  const technicalGroups=[
   ['01','Upper + fit system',['Fine quality of oil tan leather','Water repellent upper','Padded tongue for comfort','ABS non-metallic round eyelets','High quality 3D-airnet mesh lining','Comfort lining','Wider toe cap','Ergonomic design']],
   ['02','Protection system',['Composite toe cap 200J','Extra PU toe protection','Electrostatic discharge (ESD)','100% non-metallic','Kevlar midsole (nail proof)']],
   ['03','Comfort system',['Air-cooled memory foam insole','Removable & washable padded insole','Energy & shock absorbent heel','Lightweight construction']],
   ['04','Outsole performance',['PU + nitrile sole resistant to oil / acid / alkali','Anti-slip stability outsole','Anti-skid outsole stability','Abrasion resistant sole','Heat resistant outer sole','Non-marking PU sole']],
  ];
  const completeSpecs=Object.entries(technicalOverview).filter(([key,value])=>key!=='technicalImageURL'&&value).map(([label,value])=>[label,value]);
 const technicalMetaRows=[
   ['Safety standard',isPB3?'EN ISO 20345:2022':(technicalOverview.safetyStandard||'Contact us')],
  ['Safety badge',safetyBadges.join(' / ')||'Available on request'],
   ['Toe protection',isPB3?'Composite toe cap — 200 J':(technicalOverview.toeProtection||'See product specifications')],
   ['Midsole',isPB3?'Kevlar® layer — ≥1100 N':(technicalOverview.midsole||'See product specifications')],
   ['Construction',isPB3?'100% non-metallic':(technicalOverview.construction||'See product specifications')],
   ['Outsole',isPB3?'PU + nitrile sole':(technicalOverview.outsole||'See product specifications')],
   ['Reference weight',isPB3?'470 g':(technicalOverview.referenceWeight||'See product specifications')],
   ['Size range',isPB3?'EU 38–46':(technicalOverview.sizeRange||sizeOptions.join('–')||'See product specifications')],
 ];
 function validate(){if(sizeOptions.length&&!size){toast.error('Please select a size.');return false;}for(const key of Object.keys(groups)){if(!selectedOptions[key]){toast.error(`Please select ${key.toLowerCase()}.`);return false;}}if(maxQuantity<1){toast.error('This selection is out of stock.');return false;}if(quantity>maxQuantity){toast.error(`Only ${maxQuantity} available for this selection.`);return false;}return true;}
 async function addToCart(checkout=false){
  if(preview){
   if(!validate())return;
   if(!checkout){addPreviewCartItem(product,quantity,{Size:size,Colour:colourOptions[colour]?.[0]||''});navigate('/cart?preview=1');return;}
   const query=new URLSearchParams({preview:'1',product:id||'pb3-performance-s3',size,quantity:String(quantity),colour:colourOptions[colour]?.[0]||''});
   navigate(`/checkout?${query.toString()}`);return;
  }
  if(!validate())return;setBusy(true);
  try{
   if(!user){const raw=JSON.parse(localStorage.getItem('guest_cart')||'[]');const cart=Array.isArray(raw)?raw:[];const signature=o=>JSON.stringify(Object.entries(o||{}).sort());const existing=cart.find(item=>(item.product?._id||item.product)===id&&signature(item.attributes)===signature(selectedOptions));if(existing){if(existing.quantity+quantity>maxQuantity)throw new Error('Your cart quantity exceeds available stock.');existing.quantity+=quantity;}else cart.push({product,quantity,attributes:selectedOptions});localStorage.setItem('guest_cart',JSON.stringify(cart));window.dispatchEvent(new Event('guest_cart_updated'));}
   else await axios.post(`${URL}/user/cart`,{product:id,quantity,attributes:selectedOptions},{withCredentials:true,timeout:7000});
   trackAddToCart(product,quantity);
   dispatch(getCart());if(checkout)navigate('/checkout');else toast.success('Added to cart.');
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
  setBusy(true);try{await dispatch(saved?deleteOneProductFromWishlist(id):addToWishlist({product})).unwrap();if(!saved)trackAddToWishlist(product);dispatch(getWishlist());}catch{toast.error('Could not update your wishlist.');}finally{setBusy(false);}
 }
 async function openReview() {
  setMyReview(null);
  setReviewFormError("");
  reviewRef.current.showModal();
  if (preview || !user) return;
  setReviewBusy(true);
  try {
   const { data } = await axios.get(`${URL}/user/review/${id}`, { withCredentials: true, timeout: 10000 });
   setMyReview(data.review);
  } catch (error) {
   if (!error.response?.data?.canReview) setReviewFormError("Could not load your review. Close this window and try again.");
  } finally {
   setReviewBusy(false);
  }
 }

 async function saveReview(event, remove = false) {
  event.preventDefault();
  if (preview || reviewBusy) return;
  const values = remove ? null : new FormData(event.currentTarget);
  setReviewBusy(true);
  setReviewFormError("");
  try {
   if (remove) {
    await axios.delete(`${URL}/user/review/${myReview._id}`, { withCredentials: true, timeout: 12000 });
   } else {
    await axios.post(`${URL}/user/review/${id}`, values, { withCredentials: true, timeout: 12000 });
   }
   setReviewPage(1);
   setReviewRefresh((value) => value + 1);
   reviewRef.current?.close();
   toast.success(remove ? "Review removed." : "Review saved.");
  } catch (error) {
   setReviewFormError(error.response?.data?.error || "Could not save this change. Please try again.");
  } finally {
   setReviewBusy(false);
  }
 }
 if(loadState==='loading')return <main className="pd-page pd-state" aria-live="polite"><h1>Loading product…</h1><p>Getting product details and available options.</p></main>;
 if(loadState==='error'||!product)return <main className="pd-page pd-state"><h1>Product unavailable</h1><p>We couldn’t load this product. Please try again or explore the collection.</p><Link to="/collections">Back to shop <ArrowRight size={16}/></Link><Link to="/contact-us">Contact our team</Link></main>;
 const categoryName=product.category?.name||'Safety footwear';
 return <main className="pd-page">
  <nav className="pd-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/collections">Shop</Link><span>/</span><span>{product.name}</span>{preview&&<span className="pd-preview">Design preview</span>}</nav>
  <section className="pd-main" aria-label="Product details">
   <div className="pd-gallery"><div className={stageColor?'pd-gallery-stage has-photo-bg':'pd-gallery-stage'} style={stageColor?{background:stageColor}:undefined}><span className="pd-category-tag">{categoryName}</span><span className="pd-image-count">{String(imageIndex+1).padStart(2,'0')} / {String(images.length).padStart(2,'0')}</span><span className="pd-watermark" aria-hidden="true">{isPB3?'PB3':'PITBULL'}</span>{currentImage?<img key={currentImage} src={currentImage} crossOrigin="anonymous" onLoad={event=>setStageColor(cornerColor(event.currentTarget))} alt={`${product.name}, ${isPB3?['side','front','rear','top'][imageIndex]:`view ${imageIndex+1}`}`}/>:<span>No product image available</span>}<button className="pd-zoom" onClick={()=>zoomRef.current.showModal()} aria-label="Enlarge product image" disabled={!currentImage}><ArrowUpRight size={20}/></button></div><div className="pd-thumbnails">{images.map((img,i)=><button key={`${img}-${i}`} className={imageIndex===i?'active':''} aria-label={`Show ${isPB3?['side','front','rear','top'][i]:`view ${i+1}`}`} aria-pressed={imageIndex===i} onClick={()=>setImageIndex(i)}><img src={img} alt=""/><span>{isPB3?['Side','Front','Rear','Top'][i]:`View ${i+1}`}</span></button>)}</div></div>
   <div className="pd-info"><div className="pd-kicker"><span>{categoryName}</span><span>{product.code||''}</span></div><h1>{isPB3?<>PB3<br/><em>Performance<br/>S3.</em></>:<em>{product.name}</em>}</h1><p className="pd-description">{product.description}</p>
   {safetyBadges.length>0&&<div className="pd-badges"><strong>Safety badges</strong><div>{safetyBadges.map(b=><span key={b}>{b}</span>)}</div></div>}
   <div className="pd-selectors">{colourOptions.length>0&&<div><div className="pd-field-heading"><strong>Colour</strong><span>{colourOptions[colour]?.[0]}</span></div><div className="pd-colours">{colourOptions.map(([name,hex],i)=><button key={name} className={colour===i?'active':''} style={{'--swatch':hex}} aria-label={name} aria-pressed={colour===i} onClick={()=>{setColour(i);setQuantity(1);}}/>)}</div></div>}
   {sizeOptions.length>0&&<div><div className="pd-field-heading"><strong>Select size</strong><button onClick={()=>sizeRef.current.showModal()}>Size guide</button></div><div className="pd-sizes">{sizeOptions.map(s=><button key={s} className={size===s?'active':''} aria-label={`Size ${s}`} aria-pressed={size===s} onClick={()=>{setSize(s);setQuantity(1);}}>{s}</button>)}</div></div>}
   {Object.entries(groups).filter(([key])=>key!==sizeKey&&key!==colourKey).map(([key,values])=><label className="pd-extra-option" key={key}>{key}<select value={attributes[key]||''} onChange={e=>{setAttributes(a=>({...a,[key]:e.target.value}));setQuantity(1);}}><option value="">Select {key}</option>{values.map(value=><option key={value}>{value}</option>)}</select></label>)}
   </div>
   <div className="pd-price"><div><span>Unit price</span><strong>{hasPrice?formatPrice(price,currency):'Request price'}</strong></div><div><span>Total</span><strong>{hasPrice?formatPrice(price*quantity,currency):'Request quote'}</strong></div></div>
   <div className="pd-purchase"><div className="pd-quantity"><button aria-label="Decrease quantity" disabled={quantity<=1} onClick={()=>setQuantity(q=>Math.max(1,q-1))}><Minus size={13}/></button><output aria-live="polite">{quantity}</output><button aria-label="Increase quantity" disabled={quantity>=maxQuantity} onClick={()=>setQuantity(q=>Math.min(maxQuantity,q+1))}><Plus size={13}/></button></div><button className="pd-buy" disabled={busy||(!preview&&stock<1)} onClick={()=>addToCart(true)}>{busy?'Please wait…':!preview&&stock<1?'Out of stock':'Buy now'}</button><button className="pd-action-icon" aria-label={saved?'Remove from wishlist':'Save to wishlist'} aria-pressed={saved} disabled={busy} onClick={toggleSaved}><Heart size={21} fill={saved?'#9cff00':'none'}/></button><button className="pd-action-icon" aria-label="Add to cart" disabled={busy||(!preview&&stock<1)} onClick={()=>addToCart(false)}><ShoppingBag size={21}/></button></div><Link className="pd-quote" to={`/contact-us?product=${encodeURIComponent(product.name)}`}>Request bulk quote / trade price</Link>
   </div>
  </section>
  <div className="pd-benefits">{[[BadgeCheck,'100% non-metallic','Lightweight construction'],[Zap,'ESD ready','Static-sensitive workplaces'],[CalendarDays,'6-month guarantee','Manufacturing defects']].map(([Icon,title,text])=><div key={title}><Icon size={34}/><div><strong>{title}</strong><span>{text}</span></div></div>)}</div>
  <section className="pd-overview"><div className="pd-overview-copy"><span className="pd-section-index">01 / Product overview</span><h2>Safety engineered for demanding workdays.</h2><p>{product.longDescription||product.description}</p><div className="pd-overview-rows">{overviewRows.map(([number,title,text])=><div key={`${number}-${title}`}><strong>{number} <span>{title}</span></strong><p>{text}</p></div>)}</div></div><div className="pd-overview-media"><img src={isPB3?'/images/product/feature-05.png':currentImage} alt="Product construction detail" loading="lazy"/><span>Oil-tanned leather upper</span><span>EN ISO 20345:2022</span></div></section>
  <section className="pd-specifications"><div className="pd-spec-intro"><div><span className="pd-section-index">02 / Technical specification</span><h2>The complete product story, clearly structured.</h2></div><p>A structured technical overview presents the model classification, protection system, materials, outsole performance, and commercial data in one consistent format.</p></div><div className="pd-technical-layout"><div className="pd-technical-card"><span>Product technical overview</span><h3>{product.code||product.name}</h3><div className="pd-technical-image" style={technicalColor?{background:technicalColor}:undefined}><img src={technicalOverview.technicalImageURL || (isPB3?'/images/product/side.png':currentImage)} crossOrigin="anonymous" onLoad={event=>setTechnicalColor(cornerColor(event.currentTarget))} alt={`${product.name} technical overview`} loading="lazy"/></div><div className="pd-technical-meta">{technicalMetaRows.map(([label,value])=><div key={label}><span>{label}</span>{label==='Safety badge'?<div className="pd-inline-badges">{safetyBadges.map(b=><b key={b}>{b}</b>)}{!safetyBadges.length&&<strong>Available on request</strong>}</div>:<strong>{value}</strong>}</div>)}</div><button className="pd-technical-more" type="button" aria-expanded={showCompleteSpecs} onClick={()=>setShowCompleteSpecs(value=>!value)}><span>{showCompleteSpecs?'Hide complete specifications':'Show complete specifications'}</span><ChevronDown size={17}/></button>{showCompleteSpecs&&<div className="pd-complete-specs">{completeSpecs.map(([label,value],index)=><div key={`${label}-${index}`}><span>{label}</span><strong>{value}</strong></div>)}</div>}</div><div className="pd-technical-accordions">{technicalGroups.map(([number,title,items],index)=><details key={title} open={index===0}><summary><span>{number}</span><strong>{title}</strong><ChevronDown size={19}/></summary><div>{items.map((item,itemIndex)=><p key={`${title}-${itemIndex}`}><b>✓</b>{item}</p>)}</div></details>)}</div></div></section>
  <section className="pd-reviews" id="reviews">
   <h2>Customer reviews</h2>
   <p>{product.name}{preview ? " · Example reviews from the design reference" : ""}</p>
   <div className="pd-review-layout">
    <aside>
     <div className="pd-review-score"><strong>{rating ? rating.toFixed(1) : "—"}</strong><div><Stars rating={rating}/><span>Based on {reviewCount} reviews</span></div></div>
     <div className="pd-rating-bars">
      {[5, 4, 3, 2, 1].map((star, index) => {
       const percentage = isPB3 ? [85, 10, 3, 1, 1][index] :
        reviewCount ? Math.round((reviewData?.breakdown?.[star - 1] || 0) * 100 / reviewCount) : 0;
       return <div key={star}><span>{star} ☆</span><div><span style={{ width: `${percentage}%` }}/></div><span>{percentage}%</span></div>;
      })}
     </div>
     <button type="button" onClick={openReview}><SquarePen size={19}/> {user && !preview ? "Write or edit your review" : "Write a review"}</button>
    </aside>
    <div className="pd-review-list">
     {reviewsError && <article role="alert"><h3>Reviews unavailable</h3><button type="button" onClick={() => setReviewRefresh((value) => value + 1)}>Try again</button></article>}
     {!preview && !reviewData && !reviewsError && <p role="status">Loading reviews…</p>}
     {reviews.map((review, index) => (
      <article key={review._id || index}>
       <div className="pd-review-top"><Stars rating={Number(review.rating)}/><time>{review.age || (review.createdAt ? new Date(review.createdAt).toLocaleDateString() : "")}</time></div>
       <h3>{review.name || "Customer"}{preview ? <span>Sample review</span> : review.verifiedPurchase && <span>Verified purchase</span>}</h3>
       {review.title && <h4>{review.title}</h4>}
       <p>“{review.body}”</p>
       {!!review.images?.length && <div className="pd-review-photos">{review.images.map((image, photoIndex) => (
        <img key={`${image}-${photoIndex}`} src={getImageUrl(image, URL)} loading="lazy" alt={`Customer photo ${photoIndex + 1}`} />
       ))}</div>}
      </article>
     ))}
     {!reviews.length && !reviewsError && (preview || reviewData) && <article><h3>Be the first to review</h3><p>Share your experience with this product.</p></article>}
     {!preview && reviewPageCount > 1 && reviewData && (
      <nav className="pd-review-pagination" aria-label="Review pages">
       <button type="button" disabled={reviewData.page <= 1} onClick={() => setReviewPage(reviewData.page - 1)}>Previous</button>
       <span aria-live="polite">Page {reviewData.page} of {reviewPageCount}</span>
       <button type="button" disabled={reviewData.page >= reviewPageCount} onClick={() => setReviewPage(reviewData.page + 1)}>Next</button>
      </nav>
     )}
    </div>
   </div>
  </section>
  {preview ? <section className="pd-related"><span>Related products</span><h2>You may also like</h2><div>{relatedReference.map(([art,title,description,badge])=><article key={title}><div className="pd-related-image"><span>{badge}</span><img src={art==='premium'?'/images/home/product-premium-original.png':`/images/home/${art}.jpg`} alt={title} loading="lazy"/></div><div className="pd-related-copy"><h3>{title}</h3><p>{description}</p><Link to={previewProductPath(art)}>View product <ArrowRight size={19}/></Link></div></article>)}</div></section> : <ProductDiscovery current={product._id}/>}
  <dialog ref={zoomRef} className="pd-dialog pd-zoom-dialog"><button className="pd-dialog-close" aria-label="Close enlarged image" onClick={()=>zoomRef.current.close()}><X/></button>{currentImage&&<img src={currentImage} alt={product.name}/>}</dialog>
  <dialog ref={sizeRef} className="pd-dialog"><button className="pd-dialog-close" aria-label="Close size guide" onClick={()=>sizeRef.current.close()}><X/></button><h2>Size guide</h2><p>Available EU sizes: {sizeOptions.join(', ')}.</p><p>Fit can vary by model. For precise measurements and sizing advice, contact our team before ordering.</p><Link to="/contact-us" onClick={()=>sizeRef.current.close()}>Contact our team <ArrowRight size={16}/></Link></dialog>
  <dialog ref={reviewRef} className="pd-dialog pd-review-dialog" aria-labelledby="pd-review-title"
   onCancel={(event) => { if (reviewBusy) event.preventDefault(); }}>
   <button type="button" className="pd-dialog-close" aria-label="Close review form" disabled={reviewBusy} onClick={() => reviewRef.current.close()}><X/></button>
   <h2 id="pd-review-title">{myReview ? "Edit your review" : "Write a review"}</h2>
   {preview ? <p>Sample customer reviews for this design preview.</p> : (
    <>
     {reviewFormError && <p role="alert">{reviewFormError}</p>}
     <form key={myReview?._id || "new"} onSubmit={saveReview}>
      <fieldset disabled={reviewBusy}>
       <label>Display name<input name="name" required maxLength="100" defaultValue={myReview?.name || user?.firstName || ""}/></label>
       {!user && <>
        <p>Use your delivered order and checkout email to review this product.</p>
        <label>Order number<input name="orderNumber" required maxLength={25}/></label>
        <label>Checkout email<input name="email" type="email" required autoComplete="email" maxLength={254}/></label>
       </>}
       <label>Rating<select name="rating" defaultValue={myReview?.rating || 5}>{[5, 4, 3, 2, 1].map((star) => <option key={star} value={star}>{star} {star === 1 ? "star" : "stars"}</option>)}</select></label>
       <label>Review title<input name="title" required maxLength={100} defaultValue={myReview?.title || ""}/></label>
       <label>Your review<textarea name="body" required rows={5} maxLength={1000} defaultValue={myReview?.body || ""}/></label>
       {user && <label>Photos (optional, up to 3)<input type="file" multiple name="images" accept="image/jpeg,image/png,image/webp"/></label>}
       <button type="submit">{reviewBusy ? "Please wait…" : "Save review"}</button>
       {myReview && <button type="button" onClick={(event) => saveReview(event, true)}>Remove my review</button>}
      </fieldset>
     </form>
    </>
   )}
  </dialog>
 </main>;
}
