import React,{useEffect,useMemo,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {useDispatch,useSelector} from 'react-redux';
import axios from 'axios';
import toast from 'react-hot-toast';
import {Heart,ShoppingBag,ArrowRight,ChevronLeft,ChevronRight,SlidersHorizontal} from 'lucide-react';
import {URL} from '@/Common/api';
import {getImageUrl} from '@/Common/functions';
import {getWishlist,addToWishlist,deleteOneProductFromWishlist} from '@/redux/actions/user/wishlistActions';
import {previewCatalog,normalizeProduct} from './shop-catalog';
import './shop.css';
import './shop-filters.css';

const tabs=[['All products',''],['Safety shoes','safety-shoes'],['ESD','esd'],['Work shoes','work-shoes'],['PPE','ppe'],['Accessories','accessories']];
const types=['Low Ankle Boots','High Ankle Boots','Slip-on Shoes'];
const ratings=['S3 SRC','S1P','ESD Class 1'];
const sizes=['38','39','40','41','42','43','44','45'];
const pageSize=12;
export default function Collections(){
 const [params,setParams]=useSearchParams();
 const [catalog,setCatalog]=useState(previewCatalog);
 const [status,setStatus]=useState('loading');
 const [filtersOpen,setFiltersOpen]=useState(false);
 const [previewSaved,setPreviewSaved]=useState(()=>{
  try{
   const raw=localStorage.getItem('guest_wishlist');
   const items=raw?JSON.parse(raw):[];
   return Array.isArray(items)?items.map(item=>item?.product?._id||item?.product).filter(Boolean):[];
  }catch{return [];}
 });
 const [pending,setPending]=useState(null);
 const dispatch=useDispatch();
 const wishlist=useSelector(state=>state.wishlist?.wishlist||[]);
 const category=params.get('category')==='work-wear'?'work-shoes':params.get('category')||'';
 const selectedTypes=(params.get('type')||'').split(',').filter(Boolean);
 const selectedRatings=(params.get('protection')||'').split(',').filter(Boolean);
 const size=params.get('size')||'';
 const sort=params.get('sort')||'recommended';
 const search=(params.get('search')||'').trim().toLowerCase();
 useEffect(()=>{
  const controller=new AbortController();
  axios.get(`${URL}/user/products`,{params:{limit:1000},withCredentials:true,timeout:5000,signal:controller.signal}).then(({data})=>{
   if(!Array.isArray(data.products))throw new Error('Invalid product response');
   setCatalog(data.products.map(p=>normalizeProduct(p,path=>getImageUrl(path,URL))));setStatus('live');dispatch(getWishlist());
  }).catch(error=>{if(!controller.signal.aborted){setCatalog(previewCatalog);setStatus('preview');}});
  return ()=>controller.abort();
 },[dispatch]);
 const filtered=useMemo(()=>{
  const result=catalog.filter(p=>(!category||p.category===category)&&(!selectedTypes.length||selectedTypes.includes(p.type))&&(!selectedRatings.length||selectedRatings.includes(p.rating))&&(!size||p.sizes.includes(size))&&(!search||`${p.name} ${p.description} ${p.eyebrow}`.toLowerCase().includes(search)));
  if(sort==='name-asc')result.sort((a,b)=>a.name.localeCompare(b.name));
  if(sort==='name-desc')result.sort((a,b)=>b.name.localeCompare(a.name));
  if(sort==='price-asc')result.sort((a,b)=>(a.price??Infinity)-(b.price??Infinity));
  if(sort==='price-desc')result.sort((a,b)=>(b.price??-Infinity)-(a.price??-Infinity));
  return result;
 },[catalog,category,params.toString()]);
 const pageCount=Math.max(1,Math.ceil(filtered.length/pageSize));
 const page=Math.min(pageCount,Math.max(1,Math.floor(Number(params.get('page')))||1));
 const shown=filtered.slice((page-1)*pageSize,page*pageSize);
 function change(key,value){const next=new URLSearchParams(params);if(value)next.set(key,value);else next.delete(key);if(key!=='page')next.delete('page');setParams(next);}
 function toggle(key,value){const current=(params.get(key)||'').split(',').filter(Boolean);change(key,current.includes(value)?current.filter(v=>v!==value).join(','):[...current,value].join(','));}
 const isSaved=p=>p.preview?previewSaved.includes(p.id):wishlist.some(item=>(item.product?._id||item.product)===p.id);
 async function save(p){
  if(p.preview){
   try{
    const raw=localStorage.getItem('guest_wishlist');
    const items=raw?JSON.parse(raw):[];
    const exists=items.some(item=>(item?.product?._id||item?.product)===p.id);
    const next=exists
      ? items.filter(item=>(item?.product?._id||item?.product)!==p.id)
      : [...items,{product:{_id:p.id,name:p.name,imageURL:p.image,price:p.price,description:p.description,category:p.category}}];
    localStorage.setItem('guest_wishlist',JSON.stringify(next));
    setPreviewSaved(next.map(item=>item?.product?._id||item?.product).filter(Boolean));
    window.dispatchEvent(new Event('guest_wishlist_updated'));
    dispatch(getWishlist());
   }catch{toast.error('Could not update your wishlist. Please try again.');}
   return;
  }
  setPending(p.id);try{await dispatch(isSaved(p)?deleteOneProductFromWishlist(p.id):addToWishlist({product:p.raw})).unwrap();dispatch(getWishlist());}catch{toast.error('Could not update your wishlist. Please try again.');}finally{setPending(null);}
 }
 const target=p=>p.productPage||`/product/${p.id}`;
 return <main className="ps-shop">
  <section className="ps-hero"><img src="/images/home/shop-hero-shoe.png" alt="PITBULL safety boot with bright green laces"/><h1>Shop</h1></section>
  <div className="ps-layout">
   <button className="ps-filter-toggle" aria-expanded={filtersOpen} aria-controls="shop-filters" onClick={()=>setFiltersOpen(v=>!v)}><SlidersHorizontal size={18}/> {filtersOpen?'Hide filters':'Filters'}</button>
   <aside className={`ps-filters ${filtersOpen?'is-open':''}`} id="shop-filters" aria-label="Product filters"><div className="ps-filter-heading"><h2>Filters</h2><button onClick={()=>setParams({})}>Clear all</button></div>
   <fieldset><legend>Product type</legend>{types.map(type=><label key={type}><input type="checkbox" checked={selectedTypes.includes(type)} onChange={()=>toggle('type',type)}/><span>{type}</span></label>)}</fieldset>
   <fieldset><legend>Protection rating</legend>{ratings.map(rating=><label key={rating}><input type="checkbox" checked={selectedRatings.includes(rating)} onChange={()=>toggle('protection',rating)}/><span>{rating}</span></label>)}</fieldset>
   <fieldset><legend>Size (EU)</legend><div className="ps-sizes">{sizes.map(s=><button key={s} aria-pressed={size===s} className={size===s?'active':''} onClick={()=>change('size',size===s?'':s)}>{s}</button>)}</div></fieldset>
   </aside>
   <section className="ps-catalog" aria-label="Shop products">
    <div className="ps-tabs" aria-label="Product categories">{tabs.map(([label,value])=><button key={label} className={category===value?'active':''} aria-pressed={category===value} onClick={()=>change('category',value)}>{label}</button>)}</div>
    <div className="ps-results"><p aria-live="polite">Showing <strong>{filtered.length?(page-1)*pageSize+1:0}–{Math.min(page*pageSize,filtered.length)}</strong> of {filtered.length} Products{status==='preview'&&<span className="ps-preview-label">Preview collection</span>}{status==='loading'&&<span className="ps-preview-label">Loading catalog…</span>}</p><label className="ps-sort"><span>Sort by:</span><select aria-label="Sort products" value={sort} onChange={e=>change('sort',e.target.value)}><option value="recommended">Recommended</option><option value="name-asc">Name: A–Z</option><option value="name-desc">Name: Z–A</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></label></div>
    {shown.length?<div className="ps-grid">{shown.map(p=><article className="ps-card" key={p.id}><div className="ps-card-art"><Link to={target(p)} aria-label={`View ${p.name}`}><img src={p.image} alt={p.name} loading="lazy"/></Link><span className="ps-badge">{p.badge}</span><div className="ps-card-icons"><button aria-label={`${isSaved(p)?'Remove':'Save'} ${p.name}${isSaved(p)?' from wishlist':' to wishlist'}`} aria-pressed={isSaved(p)} disabled={pending===p.id} onClick={()=>save(p)}><Heart size={15} fill={isSaved(p)?'#9cff00':'none'}/></button><Link to={target(p)} aria-label={`Shop ${p.name}`}><ShoppingBag size={15}/></Link></div></div><div className="ps-card-copy"><span>{p.eyebrow}</span><h2><Link to={target(p)}>{p.name}</Link></h2><p>{p.description}</p><Link className="ps-buy" to={target(p)}>Buy now <ArrowRight size={13}/></Link></div></article>)}</div>:<div className="ps-empty"><h2>No matching products</h2><p>Try a different category, protection rating or size.</p><button onClick={()=>setParams({})}>Clear all filters</button></div>}
    {pageCount>1&&<nav className="ps-pagination" aria-label="Product pages"><button aria-label="Previous page" disabled={page===1} onClick={()=>change('page',String(page-1))}><ChevronLeft size={20}/></button>{Array.from({length:pageCount},(_,i)=>i+1).filter(n=>n===1||n===pageCount||Math.abs(n-page)<=1).map((n,i,all)=><React.Fragment key={n}>{i>0&&n-all[i-1]>1&&<span>…</span>}<button aria-label={`Page ${n}`} aria-current={page===n?'page':undefined} className={page===n?'active':''} onClick={()=>change('page',String(n))}>{n}</button></React.Fragment>)}<button aria-label="Next page" disabled={page===pageCount} onClick={()=>change('page',String(page+1))}><ChevronRight size={20}/></button></nav>}
   </section>
  </div>
 </main>;
}
