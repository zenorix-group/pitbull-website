import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Link,useNavigate,useParams} from 'react-router-dom';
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
import './pitbull-product.css';
import './product-refinements.css';


function Stars({rating}){return <span className="pd-stars" aria-label={`${rating} out of 5 stars`}>{Array.from({length:5},(_,i)=>i<Math.round(rating)?'★':'☆').join('')}</span>}
const formatPrice=(value,currency)=>new Intl.NumberFormat(currency==='EUR'?'en-IE':'en-IN',{style:'currency',currency}).format(value);

export default function PitbullProduct(){
 const {id}=useParams();const navigate=useNavigate();const dispatch=useDispatch();
 const previewProduct=getPreviewProduct(id);const preview=!!previewProduct;const isPB3=previewProduct===referenceProduct;
 const [product,setProduct]=useState(preview?previewProduct:null);
 const [loadState,setLoadState]=useState(preview?'ready':'loading');
 const [reviews,setReviews]=useState(preview?exampleReviews:[]);const [reviewsError,setReviewsError]=useState(false);
 const [related,setRelated]=useState([]);
 const [imageIndex,setImageIndex]=useState(0);const [colour,setColour]=useState(0);const [size,setSize]=useState(preview?'40':'');const [quantity,setQuantity]=useState(1);
 const [attributes,setAttributes]=useState({});const [busy,setBusy]=useState(false);const [savedPreview,setSavedPreview]=useState(()=>{
  try{
   const items=JSON.parse(localStorage.getItem('guest_wishlist')||'[]');
   return Array.isArray(items)&&items.some(item=>(item?.product?._id||item?.product)===id);
  }catch{return false;}
 });const [reviewBusy,setReviewBusy]=useState(false);
 const wishlist=useSelector(state=>state.wishlist?.wishlist||[]);const user=useSelector(state=>state.user?.user);
 const zoomRef=useRef(null),sizeRef=useRef(null),reviewRef=useRef(null);
 useEffect(()=>{
  window.scrollTo(0,0);setImageIndex(0);setColour(0);setQuantity(1);setAttributes({});setSavedPreview(()=>{try{const items=JSON.parse(localStorage.getItem('guest_wishlist')||'[]');return Array.isArray(items)&&items.some(item=>(item?.product?._id||item?.product)===id);}catch{return false;}});setReviewsError(false);setRelated([]);
  if(preview){setProduct(previewProduct);setReviews(previewProduct===referenceProduct?exampleReviews:[]);setSize(previewProduct.sizes.includes('40')?'40':previewProduct.sizes[0]);setLoadState('ready');return;}
  const controller=new AbortController();setLoadState('loading');setProduct(null);setReviews([]);setSize('');
  axios.get(`${URL}/user/product/${id}`,{timeout:7000,signal:controller.signal,withCredentials:true}).then(({data})=>{
   if(!data.product)throw new Error('Product not found');
   setProduct(data.product);setLoadState('ready');dispatch(getWishlist());
   const categoryId=data.product.category?._id||data.product.category;
   axios.get(`${URL}/user/products`,{params:{limit:5,...(categoryId?{category:categoryId}:{})},timeout:5000,signal:controller.signal}).then(({data:r})=>setRelated((r.products||[]).filter(p=>p._id!==id).slice(0,4))).catch(()=>{});
  }).catch(()=>{if(!controller.signal.aborted)setLoadState('error');});
  axios.get(`${URL}/user/reviews/${id}`,{timeout:7000,signal:controller.signal,withCredentials:true}).then(({data})=>setReviews(data.reviews||[])).catch(()=>{if(!controller.signal.aborted)setReviewsError(true);});
  return ()=>controller.abort();
 },[id,preview,dispatch]);
 const groups=useMemo(()=>{
  const map={};for(const a of product?.attributes||[]){if(a.name&&a.value&&(a.quantity===undefined||a.quantity>0)){if(!map[a.name])map[a.name]=[];if(!map[a.name].includes(String(a.value)))map[a.name].push(String(a.value));}}return map;
 },[product]);
 const sizeKey=Object.keys(groups).find(k=>/size|\beu\b/i.test(k));const colourKey=Object.keys(groups).find(k=>/colou?r/i.test(k));
 const sizeOptions=preview?product?.sizes||[]:(sizeKey?groups[sizeKey]:[]);
 const colourOptions=preview?product?.colours||[]:(colourKey?groups[colourKey].map(c=>[c,/^#[a-f\d]{3,8}$/i.test(c)?c:({navy:'#203552',black:'#151919',lime:'#9cff00',green:'#4c7b2a',brown:'#61422c',red:'#b62223'}[c.toLowerCase()]||'#5d655c')]):[]);
 const selectedOptions={...attributes,...(sizeKey&&size?{[sizeKey]:size}:{}),...(colourKey&&colourOptions[colour]?{[colourKey]:colourOptions[colour][0]}:{})};
 const stock=preview?99:Number(product?.stockQuantity??0);
 const variantStock=(product?.attributes||[]).filter(a=>selectedOptions[a.name]===String(a.value)&&Number.isFinite(Number(a.quantity))).map(a=>Number(a.quantity));
 const maxQuantity=preview?99:Math.min(stock,...variantStock);
 const saved=preview?savedPreview:wishlist.some(item=>(item.product?._id||item.product)===id);
 const images=preview?product?.images||[]:[product?.imageURL,...(product?.moreImageURL||[])].filter(Boolean).map(img=>getImageUrl(img,URL));
 const currentImage=images[imageIndex]||images[0];
 const price=Number(product?.price);const hasPrice=product?.price!==null&&product?.price!==undefined&&Number.isFinite(price);const currency=preview?'EUR':product?.currency||'INR';
 const specs=preview?product?.specs||[]:(product?.attributes||[]).filter(a=>a.name&&a.value).map(a=>[a.name,String(a.value)]);
 const featureList=isPB3?featureCards:[];
 const reviewCount=isPB3?142:reviews.length;const rating=isPB3?4.8:reviews.length?reviews.reduce((sum,r)=>sum+Number(r.rating||0),0)/reviews.length:0;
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
   dispatch(getCart());if(checkout)navigate('/checkout');else toast.success('Added to cart.');
  }catch(error){toast.error(error.response?.data?.error||error.message||'Could not add this item to your cart.');}finally{setBusy(false);}
 }
 async function toggleSaved(){
  if(preview){
   try{
    const raw=localStorage.getItem('guest_wishlist');
    const items=raw?JSON.parse(raw):[];
    const exists=items.some(item=>(item?.product?._id||item?.product)===id);
    const next=exists?items.filter(item=>(item?.product?._id||item?.product)!==id):[...items,{product:{...product,_id:id,imageURL:product.images?.[0]}}];
    localStorage.setItem('guest_wishlist',JSON.stringify(next));
    setSavedPreview(!exists);dispatch(getWishlist());window.dispatchEvent(new Event('guest_wishlist_updated'));
    toast.success(exists?'Removed from wishlist':'Added to wishlist');
   }catch{toast.error('Could not update your wishlist.');}
   return;
  }
  setBusy(true);try{await dispatch(saved?deleteOneProductFromWishlist(id):addToWishlist({product})).unwrap();dispatch(getWishlist());}catch{toast.error('Could not update your wishlist.');}finally{setBusy(false);}
 }
 async function submitReview(event){event.preventDefault();if(preview)return;const form=event.currentTarget;const values=new FormData(form);values.set('product',id);setReviewBusy(true);try{await axios.post(`${URL}/user/review/${id}`,values,{withCredentials:true,timeout:10000});const {data}=await axios.get(`${URL}/user/reviews/${id}`,{withCredentials:true});setReviews(data.reviews||[]);setReviewsError(false);reviewRef.current.close();form.reset();toast.success('Your review was submitted.');}catch(error){toast.error(error.response?.data?.error||'Could not submit your review. Please try again.');}finally{setReviewBusy(false);}}
 if(loadState==='loading')return <main className="pd-page pd-state" aria-live="polite"><h1>Loading product…</h1><p>Getting product details and available options.</p></main>;
 if(loadState==='error'||!product)return <main className="pd-page pd-state"><h1>Product unavailable</h1><p>We couldn’t load this product. Please try again or explore the collection.</p><Link to="/collections">Back to shop <ArrowRight size={16}/></Link><Link to="/contact-us">Contact our team</Link></main>;
 const categoryName=product.category?.name||'Safety footwear';
 return <main className="pd-page">
  <nav className="pd-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/collections">Shop</Link><span>/</span><span>{product.name}</span>{preview&&<span className="pd-preview">Design preview</span>}</nav>
  <section className="pd-main" aria-label="Product details">
   <div className="pd-gallery"><div className="pd-gallery-stage"><span className="pd-category-tag">{categoryName}</span><span className="pd-image-count">{String(imageIndex+1).padStart(2,'0')} / {String(images.length).padStart(2,'0')}</span><span className="pd-watermark" aria-hidden="true">{isPB3?'PB3':'PITBULL'}</span>{currentImage?<img src={currentImage} alt={`${product.name}, ${isPB3?['side','front','rear','top'][imageIndex]:`view ${imageIndex+1}`}`}/>:<span>No product image available</span>}<button className="pd-zoom" onClick={()=>zoomRef.current.showModal()} aria-label="Enlarge product image" disabled={!currentImage}><ArrowUpRight size={20}/></button></div><div className="pd-thumbnails">{images.map((img,i)=><button key={`${img}-${i}`} className={imageIndex===i?'active':''} aria-label={`Show ${isPB3?['side','front','rear','top'][i]:`view ${i+1}`}`} aria-pressed={imageIndex===i} onClick={()=>setImageIndex(i)}><img src={img} alt=""/><span>{isPB3?['Side','Front','Rear','Top'][i]:`View ${i+1}`}</span></button>)}</div></div>
   <div className="pd-info"><div className="pd-kicker"><span>{categoryName}</span><span>{product.code||''}</span></div><h1>{isPB3?<>PB3<br/><em>Performance<br/>S3.</em></>:<em>{product.name}</em>}</h1><p className="pd-description">{product.description}</p>
   {preview&&product.badges.length>0&&<div className="pd-badges"><strong>Safety badges</strong><div>{product.badges.map(b=><span key={b}>{b}</span>)}</div></div>}
   <div className="pd-selectors">{colourOptions.length>0&&<div><div className="pd-field-heading"><strong>Colour</strong><span>{colourOptions[colour]?.[0]}</span></div><div className="pd-colours">{colourOptions.map(([name,hex],i)=><button key={name} className={colour===i?'active':''} style={{'--swatch':hex}} aria-label={name} aria-pressed={colour===i} onClick={()=>{setColour(i);setQuantity(1);}}/>)}</div></div>}
   {sizeOptions.length>0&&<div><div className="pd-field-heading"><strong>Select size</strong><button onClick={()=>sizeRef.current.showModal()}>Size guide</button></div><div className="pd-sizes">{sizeOptions.map(s=><button key={s} className={size===s?'active':''} aria-label={`Size ${s}`} aria-pressed={size===s} onClick={()=>{setSize(s);setQuantity(1);}}>{s}</button>)}</div></div>}
   {Object.entries(groups).filter(([key])=>key!==sizeKey&&key!==colourKey).map(([key,values])=><label className="pd-extra-option" key={key}>{key}<select value={attributes[key]||''} onChange={e=>{setAttributes(a=>({...a,[key]:e.target.value}));setQuantity(1);}}><option value="">Select {key}</option>{values.map(value=><option key={value}>{value}</option>)}</select></label>)}
   </div>
   <div className="pd-price"><div><span>Unit price</span><strong>{hasPrice?formatPrice(price,currency):'Request price'}</strong></div><div><span>Total</span><strong>{hasPrice?formatPrice(price*quantity,currency):'Request quote'}</strong></div></div>
   <div className="pd-purchase"><div className="pd-quantity"><button aria-label="Decrease quantity" disabled={quantity<=1} onClick={()=>setQuantity(q=>Math.max(1,q-1))}><Minus size={13}/></button><output aria-live="polite">{quantity}</output><button aria-label="Increase quantity" disabled={quantity>=maxQuantity} onClick={()=>setQuantity(q=>Math.min(maxQuantity,q+1))}><Plus size={13}/></button></div><button className="pd-buy" disabled={busy||(!preview&&stock<1)} onClick={()=>addToCart(true)}>{busy?'Please wait…':!preview&&stock<1?'Out of stock':'Buy now'}</button><button className="pd-action-icon" aria-label={saved?'Remove from wishlist':'Save to wishlist'} aria-pressed={saved} disabled={busy} onClick={toggleSaved}><Heart size={21} fill={saved?'#9cff00':'none'}/></button><button className="pd-action-icon" aria-label="Add to cart" disabled={busy||(!preview&&stock<1)} onClick={()=>addToCart(false)}><ShoppingBag size={21}/></button></div><Link className="pd-quote" to={`/contact-us?product=${encodeURIComponent(product.name)}`}>Request bulk quote / trade price</Link>
   </div>
  </section>
  {isPB3&&<div className="pd-benefits">{[[BadgeCheck,'100% non-metallic','Lightweight construction'],[Zap,'ESD ready','Static-sensitive workplaces'],[CalendarDays,'6-month guarantee','Manufacturing defects']].map(([Icon,title,text])=><div key={title}><Icon size={34}/><div><strong>{title}</strong><span>{text}</span></div></div>)}</div>}
  {featureList.length>0&&<section className="pd-features"><div className="pd-section-heading"><h2>Key safety + comfort features</h2><p>Maximum six feature cards. Use only the actual<br/>construction fitted to the model.</p></div><div className="pd-feature-grid">{featureList.map(([number,title,description])=><article key={number}><img src={`/images/product/feature-${number}.png`} alt={`${title}. ${description}`} loading="lazy"/></article>)}</div></section>}
  <section className="pd-story"><h2>Product story</h2>{preview?<div className="pd-timeline">{product.story.map((text,i)=><article key={text} className={i%2?'is-right':''}><p>{text}</p></article>)}</div>:<div className="pd-live-story"><p>{product.longDescription||product.description}</p></div>}</section>
  <section className="pd-specifications"><h2>Technical specification</h2><p>Detailed performance metrics and material composition for the {product.name}<br/>Engineered for the job.</p><div className="pd-spec-table"><table><thead><tr><th>Field</th><th>Specification</th></tr></thead><tbody>{specs.length?specs.map(([key,value],i)=><tr key={`${key}-${i}`}><th scope="row">{key}</th><td>{value}</td></tr>):<tr><td colSpan="2">Contact our team for this model’s technical specification.</td></tr>}</tbody></table>{(isPB3?[
   ['Reference weight','Model weight varies by selected size. Contact our team for the model-specific weight.'],['Colour',colourOptions.map(c=>c[0]).join(' / ')],['EU size range','38–46'],['Reference price',formatPrice(120,'EUR')],['Guarantee','6-month guarantee against manufacturing defects.'],
  ]:[['Colour',colourOptions.map(c=>c[0]).join(' / ')||'Contact us for available colours'],['EU size range',sizeOptions.join(', ')||'Contact us for available sizes'],['Price',hasPrice?formatPrice(price,currency):'Available on request']]).map(([label,text])=><details key={label}><summary>{label}<ChevronDown size={17}/></summary><p>{text}</p></details>)}</div></section>
  <section className="pd-reviews"><h2>Customer reviews</h2><p>{product.name}{preview?' · Example reviews from the design reference':''}</p><div className="pd-review-layout"><aside><div className="pd-review-score"><strong>{rating?rating.toFixed(1):'—'}</strong><div><Stars rating={rating}/><span>Based on {reviewCount} reviews</span></div></div><div className="pd-rating-bars">{[5,4,3,2,1].map((star,i)=>{const percentage=isPB3?[85,10,3,1,1][i]:reviews.length?Math.round(reviews.filter(r=>Math.round(r.rating)===star).length/reviews.length*100):0;return <div key={star}><span>{star} ☆</span><div><span style={{width:`${percentage}%`}}/></div><span>{percentage}%</span></div>;})}</div><button onClick={()=>reviewRef.current.showModal()}><SquarePen size={19}/> Write a review</button></aside><div className="pd-review-list">{reviews.length?reviews.map((r,i)=><article key={r._id||i}><div className="pd-review-top"><Stars rating={Number(r.rating)}/><time>{r.age||(r.createdAt?new Date(r.createdAt).toLocaleDateString():'')}</time></div><h3>{r.name||'Customer'}{preview?<span>Sample review</span>:r.verifiedPurchase?<span>Verified purchase</span>:null}</h3>{r.title&&<h4>{r.title}</h4>}<p>“{r.body}”</p></article>):<article><h3>{reviewsError?'Reviews unavailable':'Be the first to review'}</h3><p>{reviewsError?'Reviews could not be loaded. Please try again later.':'Share your experience with this product.'}</p></article>}</div></div></section>
  <section className="pd-related"><span>Related products</span><h2>You may also like</h2><div>{preview?relatedReference.map(([art,title,description,badge])=><article key={title}><div className="pd-related-image"><span>{badge}</span><img src={art==='premium'?'/images/home/product-premium-original.png':`/images/home/${art}.jpg`} alt={title} loading="lazy"/></div><div className="pd-related-copy"><h3>{title}</h3><p>{description}</p><Link to={previewProductPath(art)}>View product <ArrowRight size={19}/></Link></div></article>):related.length?related.map(p=><article key={p._id}><div className="pd-related-image"><img src={getImageUrl(p.imageURL,URL)} alt={p.name} loading="lazy"/></div><div className="pd-related-copy"><h3>{p.name}</h3><p>{p.description}</p><Link to={`/product/${p._id}`}>View product <ArrowRight size={19}/></Link></div></article>):<p className="pd-related-empty">Explore more safety footwear in our <Link to="/collections">shop</Link>.</p>}</div></section>
  <dialog ref={zoomRef} className="pd-dialog pd-zoom-dialog"><button className="pd-dialog-close" aria-label="Close enlarged image" onClick={()=>zoomRef.current.close()}><X/></button>{currentImage&&<img src={currentImage} alt={product.name}/>}</dialog>
  <dialog ref={sizeRef} className="pd-dialog"><button className="pd-dialog-close" aria-label="Close size guide" onClick={()=>sizeRef.current.close()}><X/></button><h2>Size guide</h2><p>Available EU sizes: {sizeOptions.join(', ')}.</p><p>Fit can vary by model. For precise measurements and sizing advice, contact our team before ordering.</p><Link to="/contact-us" onClick={()=>sizeRef.current.close()}>Contact our team <ArrowRight size={16}/></Link></dialog>
  <dialog ref={reviewRef} className="pd-dialog pd-review-dialog"><button className="pd-dialog-close" aria-label="Close review form" onClick={()=>reviewRef.current.close()}><X/></button><h2>Write a review</h2>{preview?<p>This is a design preview. Reviews are examples from the Figma reference; new reviews can be submitted for live products.</p>:<form onSubmit={submitReview}><label>Name<input name="name" required maxLength="100" defaultValue={user?.firstName||''}/></label><label>Email<input name="email" type="email" required defaultValue={user?.email||''}/></label><label>Rating<select name="rating" defaultValue="5">{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} stars</option>)}</select></label><label>Review title<input name="title" required maxLength="150"/></label><label>Your review<textarea name="body" required rows="5" maxLength="3000"/></label><button type="submit" disabled={reviewBusy}>{reviewBusy?'Submitting…':'Submit review'}</button></form>}</dialog>
 </main>;
}
