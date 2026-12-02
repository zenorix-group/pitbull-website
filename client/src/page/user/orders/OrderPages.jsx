import React,{useEffect,useRef,useState} from 'react';
import {Link,useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {useSelector} from 'react-redux';
import axios from 'axios';
import toast from 'react-hot-toast';
import {Check,Download,SlidersHorizontal,Headphones,ChevronLeft,ChevronRight,X,Package,Truck,BadgeCheck} from 'lucide-react';
import {URL} from '../../../Common/api';
import {getImageUrl} from '../../../Common/functions';
import {addPreviewCartItem} from '../../../Common/preview-cart';
import {getPreviewProduct} from '../others/preview-products';
import {money} from '../components/checkout-reference';
import CourierStatus from '../components/CourierStatus';
import {sampleOrders,normalizeOrder,statusLabel,orderNumber,dateText} from './order-data';
import {useSessionPending} from '../../../Common/session';
import './orders.css';

const imageFor = product => { const src=product?.imageURL || product?.image; return src?.startsWith('/') ? src : src ? getImageUrl(src,URL) : null; };
function Status({status}) { return <span className={`po-status po-status-${String(status || 'pending').replaceAll(' ','-')}`}><i/>{statusLabel(status)}</span>; }
function PreviewNote(){return <div className="po-preview">Development preview · Sample order data. No sign-in or real purchase required.</div>;}
function AccountTabs(){return <nav className="po-tabs" aria-label="Account navigation">{[['Profile','/dashboard/profile'],['My orders','/my-orders'],['Wishlist','/wishlist'],['Addresses','/dashboard/addresses'],['Account settings','/dashboard/profile']].map(([label,path])=><Link key={label} to={path} className={label==='My orders'?'is-current':''} aria-current={label==='My orders'?'page':undefined}>{label}</Link>)}</nav>;}
function AccountGate({details=false}){return <main className="po-page"><div className="po-state"><Package size={42}/><h1>{details?'Order details':'My orders'}</h1><p>Sign in to view your orders.</p><Link className="po-primary" to={`/login?redirect=${encodeURIComponent(details?window.location.pathname:'/my-orders')}`}>Sign in</Link>{import.meta.env.DEV&&<Link to={details?'/my-orders/PB-10482?preview=1':'/my-orders?preview=1'}>Open design preview →</Link>}</div></main>;}

async function buyAgain(order,navigate,setBusy=()=>{},onlyItem) {
  const products=onlyItem?[onlyItem]:order.products;
  if(order.preview){for(const item of products){const p=getPreviewProduct(item.productId?._id);if(p)addPreviewCartItem(p,item.quantity,item.attributes || {});}navigate('/cart?preview=1');return;}
  setBusy(true);
  let added=0;
  try {
    const current = await Promise.all(products.map(async item => {
      if(!item.productId?._id)throw new Error('An item in this order is no longer available.');
      const {data}=await axios.get(`${URL}/user/product/${item.productId._id}`,{withCredentials:true,timeout:8000});
      return {item,product:data.product};
    }));
    for(const {item,product} of current) {
      if(!product||Number(product.stockQuantity)<item.quantity) {toast.error('An item needs a new selection or is out of stock.');navigate(`/product/${item.productId._id}`);return;}
      for(const [name,value] of Object.entries(item.attributes||{})) {
        const option=(product.attributes||[]).find(a=>a.name===name&&String(a.value)===String(value));
        if(!option||Number(option.quantity)<item.quantity){toast('Please check this product’s current options.');navigate(`/product/${product._id}`);return;}
      }
    }
    for(const {item,product} of current){await axios.post(`${URL}/user/cart`,{product:product._id,quantity:item.quantity,attributes:item.attributes||{}},{withCredentials:true,timeout:8000});added++;}
    window.dispatchEvent(new Event('guest_cart_updated'));navigate('/cart');
  } catch {toast.error(added?'Some items were added. Review your cart before trying again.':'Could not add these products. Please try again.');if(added){window.dispatchEvent(new Event('guest_cart_updated'));navigate('/cart');}} finally {setBusy(false);}
}

export function MyOrders(){
  const user=useSelector(s=>s.user.user),[params,setParams]=useSearchParams(),preview=import.meta.env.DEV&&params.get('preview')==='1';
  const [orders,setOrders]=useState([]),[total,setTotal]=useState(0),[state,setState]=useState('loading'),[retry,setRetry]=useState(0),[filters,setFilters]=useState(false);
  const [buying,setBuying]=useState(null);
  const navigate=useNavigate();const page=Math.max(1,parseInt(params.get('page'))||1),status=params.get('status')||'',limit=10;
  const sessionPending=useSessionPending();
  useEffect(()=>{
    window.scrollTo(0,0);if(!user&&!preview)return;
    if(preview){const found=sampleOrders.filter(o=>!status||o.status===status);setOrders(found.slice((page-1)*limit,page*limit).map(normalizeOrder));setTotal(found.length);setState('ready');return;}
    const controller=new AbortController();setState('loading');axios.get(`${URL}/user/orders`,{params:{page,limit,...(status?{status}:{})},withCredentials:true,timeout:10000,signal:controller.signal}).then(({data})=>{setOrders((data.orders||[]).map(normalizeOrder));setTotal(Number(data.totalAvailableOrders)||0);setState('ready');}).catch(()=>{if(!controller.signal.aborted)setState('error');});return()=>controller.abort();
  },[user,preview,page,status,retry]);
  if(!user&&!preview)return sessionPending?<main className="po-page"><div className="po-state" role="status">Loading your orders…</div></main>:<AccountGate/>;
  const detailHref=order=>`/my-orders/${order._id}${preview?'?preview=1':''}`;
  const change=(key,value)=>{const next=new URLSearchParams(params);value?next.set(key,String(value)):next.delete(key);if(key!=='page')next.delete('page');setParams(next);};
  return <main className="po-page po-orders"><nav className="po-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><span>My orders</span></nav>{preview&&<PreviewNote/>}<header className="po-list-heading"><span>Account</span><h1>My orders</h1><span className="po-order-count">{total} {total===1?'order':'orders'}</span></header><AccountTabs/>
    <div className="po-toolbar"><span>Order history</span><button aria-expanded={filters} aria-controls="po-filters" onClick={()=>setFilters(v=>!v)}><SlidersHorizontal size={15}/>Filter</button></div>
    {filters&&<div id="po-filters" className="po-filters"><label>Order status<select aria-label="Order status" value={status} onChange={e=>change('status',e.target.value)}><option value="">All orders</option>{['pending','processing','shipped','delivered','canceled','returned'].map(s=><option value={s} key={s}>{statusLabel(s)}</option>)}</select></label>{status&&<button onClick={()=>change('status','')}>Clear filter</button>}</div>}
    {state==='loading'?<div className="po-state" role="status">Loading your orders…</div>:state==='error'?<div className="po-state" role="alert"><h2>Orders could not be loaded</h2><p>Please check your connection and try again.</p><button className="po-primary" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:!orders.length?<div className="po-state"><Package size={40}/><h2>{status?'No matching orders':'No orders yet'}</h2><Link to="/collections">Explore products →</Link></div>:<div className="po-order-list">{orders.map(order=><article className="po-order-card" key={order._id}><div className="po-order-meta"><div><span>Order number</span><strong>#{orderNumber(order)}</strong></div><div><span>Date placed</span><strong>{dateText(order.createdAt,true)}</strong></div><div><span>Status</span><Status status={order.status}/></div></div><div className="po-card-body"><div className="po-product-previews">{(order.preview&&order.status==='delivered'?[...order.products].reverse():order.products).slice(0,3).map((item,i)=><Link to={detailHref(order)} key={i} aria-label={`View ${item.productId?.name || 'product'} in order ${orderNumber(order)}`}>{imageFor(item.productId)?<img src={imageFor(item.productId)} alt={item.productId.name}/>:<Package size={32}/>}<span>x{item.quantity}</span></Link>)}</div><div className="po-order-actions"><span>Total ({order.products.reduce((sum,p)=>sum+p.quantity,0)} items)</span><strong>{money(order.totalPrice,order.currency)}</strong><div><Link className="po-primary" to={detailHref(order)}>View order</Link>{order.status==='shipped'?<Link className="po-secondary" to={`${detailHref(order)}#delivery-status`}>Track</Link>:<button className="po-secondary" disabled={buying!==null} onClick={()=>buyAgain(order,navigate,active=>setBuying(active?order._id:null))}>{buying===order._id?'Adding…':'Buy again'}</button>}</div></div></div></article>)}</div>}
    {total>limit&&<nav className="po-pagination" aria-label="Order pages"><button aria-label="Previous orders" disabled={page<=1} onClick={()=>change('page',page-1)}><ChevronLeft size={18}/></button><span>Page {page} of {Math.ceil(total/limit)}</span><button aria-label="Next orders" disabled={page>=Math.ceil(total/limit)} onClick={()=>change('page',page+1)}><ChevronRight size={18}/></button></nav>}
  </main>;
}

export function MyOrderDetails(){
  const user=useSelector(s=>s.user.user),{id}=useParams(),[params]=useSearchParams(),preview=import.meta.env.DEV&&params.get('preview')==='1';
  const [order,setOrder]=useState(null),[state,setState]=useState('loading'),[retry,setRetry]=useState(0),[invoiceBusy,setInvoiceBusy]=useState(false),[buying,setBuying]=useState(false);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [returnBusy, setReturnBusy] = useState(false);
  const [returnError, setReturnError] = useState("");
  const returnDialog = useRef(null);
  const dialog=useRef(null),navigate=useNavigate();
  const sessionPending=useSessionPending();
  useEffect(()=>{
    if(!user&&!preview)return;window.scrollTo(0,0);
    if(preview){const sample=sampleOrders.find(o=>o._id===id);setOrder(sample?normalizeOrder(sample):null);setState(sample?'ready':'error');return;}
    const controller=new AbortController();setState('loading');axios.get(`${URL}/user/order/${id}`,{withCredentials:true,timeout:10000,signal:controller.signal}).then(({data})=>{if(!data.order)throw new Error('Order not found');setOrder(normalizeOrder({...data.order,paymentStatus:data.paymentStatus}));setState('ready');}).catch(()=>{if(!controller.signal.aborted)setState('error');});return()=>controller.abort();
  },[id,preview,user,retry]);
  useEffect(()=>{if(state==='ready'&&window.location.hash==='#delivery-status')document.getElementById('delivery-status')?.scrollIntoView({block:'center'});},[state]);
  if(!user&&!preview)return sessionPending?<main className="po-page"><div className="po-state" role="status">Loading order…</div></main>:<AccountGate details/>;
  if(state!=='ready'||!order)return <main className="po-page"><div className="po-state" role={state==='loading'?'status':'alert'}><h1>{state==='loading'?'Loading order…':'Order unavailable'}</h1>{state!=='loading'&&<><p>We could not load this order. It may be unavailable or the server could not be reached.</p>{!preview&&<button className="po-primary" onClick={()=>setRetry(v=>v+1)}>Retry</button>}<Link to={`/my-orders${preview?'?preview=1':''}`}>Back to my orders</Link></>}</div></main>;
  const stages=['Order placed','Processing','Shipped','Out for delivery','Delivered'];
  const statusIndex=({pending:0,processing:1,shipped:2,'out for delivery':3,delivered:4})[order.status]??-1;
  const delivered=order.statusHistory?.findLast(h=>h.status==='delivered')?.date;
  const deliveryTime = Date.parse(delivered || order.deliveryDate);
  const canRequestReturn = !preview && order.status === "delivered" &&
    Number.isFinite(deliveryTime) && Date.now() - deliveryTime <= 7 * 86400000;
  const address=order.address||{},billing=order.billing||{};
  const listHref=`/my-orders${preview?'?preview=1':''}`;
  const submitReturn = async (event) => {
    event.preventDefault();
    if (returnBusy) return;
    const reason = new FormData(event.currentTarget).get("reason").trim();
    if (!reason) {
      setReturnError("Enter the reason for your return.");
      return;
    }
    setReturnBusy(true);
    setReturnError("");
    try {
      const { data } = await axios.post(`${URL}/user/request-return/${encodeURIComponent(order._id)}`,
        { reason }, { withCredentials: true, timeout: 12000 });
      setOrder((current) => ({ ...current, status: data.order.status, statusHistory: data.order.statusHistory }));
      returnDialog.current?.close();
      toast.success("Return request submitted.");
    } catch (error) {
      setReturnError(error.response?.data?.error || "Could not submit your return request. Check the order status before trying again.");
    } finally {
      setReturnBusy(false);
    }
  };
  const invoice=async()=>{if(preview){toast('Invoices are available for real orders. This is a design preview.');return;}setInvoiceBusy(true);try{const response=await axios.get(`${URL}/user/order-invoice/${order._id}`,{responseType:'blob',withCredentials:true,timeout:15000});if(!response.headers['content-type']?.includes('application/pdf'))throw new Error('Invoice unavailable');const href=window.URL.createObjectURL(response.data),link=document.createElement('a');link.href=href;link.download=`PITBULL-${orderNumber(order)}-invoice.pdf`;link.click();setTimeout(()=>window.URL.revokeObjectURL(href),1000);}catch{toast.error('The invoice could not be downloaded. Please try again.');}finally{setInvoiceBusy(false);}};
  return <main className="po-page po-details"><nav className="po-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to={listHref}>My orders</Link><span>/</span><span>Order #{orderNumber(order)}</span></nav>{preview&&<PreviewNote/>}<header className="po-detail-heading"><h1>Order#{orderNumber(order)}</h1><div><Status status={order.status}/><span>Placed on {dateText(order.createdAt)}</span><i>•</i><strong>Total: {money(order.totalPrice,order.currency)}</strong></div><button className="po-invoice" onClick={invoice} disabled={invoiceBusy}><Download size={15}/>{invoiceBusy?'Downloading…':'Invoice'}</button></header>
    <div className="po-detail-grid"><div className="po-detail-main"><section className="po-panel po-delivery" id="delivery-status"><h2>Delivery Status</h2>{statusIndex>=0?<ol className="po-progress" style={{'--progress':`${statusIndex/4*100}%`}}>{stages.map((label,i)=><li key={label} className={i<=statusIndex?'is-complete':''} aria-current={i===statusIndex?'step':undefined}><span>{i<=statusIndex?<Check size={17}/>:i+1}</span><small>{label}</small></li>)}</ol>:<p className="po-special-status">{statusLabel(order.status)}</p>}<div className="po-tracking-summary"><div><p>{order.status==='delivered'?<>Delivered{delivered&&<> on <strong>{dateText(delivered)}</strong></>}</>:<>Estimated delivery: <strong>{dateText(order.deliveryDate)}</strong></>}</p><span>Tracking: {order.shipment?.awb || order.trackingId || 'Not yet assigned'}</span></div><button className="po-secondary" disabled={!order.shipment?.awb&&!order.trackingId} onClick={()=>{setTrackingOpen(true);dialog.current.showModal();}}>Track shipment</button></div></section>
    <section className="po-panel po-detail-products"><h2>Items in this order</h2>{order.products.map((item,i)=><article className="po-detail-item" key={i}><div className="po-detail-art">{imageFor(item.productId)?<img src={imageFor(item.productId)} alt={item.productId?.name}/>:<Package size={32}/>}</div><div className="po-detail-item-copy"><h3>{item.productId?.name||'Product unavailable'}</h3><p>{Object.entries(item.attributes).map(([k,v])=>`${k}: ${v}`).join(' | ')} | QTY: {item.quantity}</p><div><Link className="po-secondary" to={item.productId?._id?`/product/${item.productId._id}`:'/collections'}>View product</Link><button className="po-primary" disabled={buying} onClick={()=>buyAgain(order,navigate,setBuying,item)}>{buying?'Adding…':'Buy again'}</button></div></div><strong>{money(item.price*item.quantity,order.currency)}</strong></article>)}</section></div>
    <aside className="po-detail-side"><section className="po-panel po-payment"><h2>Payment summary</h2><dl><div><dt>Subtotal</dt><dd>{money(order.subTotal,order.currency)}</dd></div>{order.discount>0&&<div className="po-discount"><dt>Discount</dt><dd>−{money(order.discount,order.currency)}</dd></div>}<div><dt>Shipping</dt><dd>{order.shipping===0?'FREE':money(order.shipping,order.currency)}</dd></div><div><dt>{preview || order.taxIncluded ? 'Tax included' : 'Tax'}</dt><dd>{preview?'Included':money(order.tax,order.currency)}</dd></div></dl><div className="po-payment-total"><span>Total</span><strong>{money(order.totalPrice,order.currency)}</strong></div><p className={`po-payment-state ${order.paymentStatus==='success'?'is-paid':''}`}><BadgeCheck size={16}/>{order.paymentStatus==='success'?'Payment completed':order.paymentStatus==='refunded'?'Payment refunded':'Payment status not confirmed'}</p></section>
    <section className="po-panel po-address"><h2>Delivery address</h2>{address.address?<address><strong>{[address.firstName,address.lastName].filter(Boolean).join(' ')}</strong><br/>{address.address}<br/>{address.pinCode} {address.city}{address.regionState&&`, ${address.regionState}`}<br/>{address.country}</address>:<p>Address details are unavailable.</p>}</section>
    <section className="po-panel po-billing"><h2>Billing info</h2><p>{billing.billingType==='business'?'Business':'Individual'} – {billing.company||[address.firstName,address.lastName].filter(Boolean).join(' ')||'Not provided'}</p><small>{billing.billingType==='business'?'VAT / Tax ID':'CF'}: {billing.vatId||billing.fiscalCode||'Not provided'}</small>{billing.sameBilling===false&&billing.billingAddress&&<p>{billing.billingAddress}</p>}</section>
    <section className="po-panel po-help">
      <h2>Need help?</h2><p>Contact the PITBULL team about this order.</p>
      {canRequestReturn && <button className="po-primary" onClick={() => {
        setReturnError("");
        returnDialog.current.querySelector("form").reset();
        returnDialog.current.showModal();
      }}>Request a return</button>}
      <Link className="po-secondary" to={`/contact-us?order=${encodeURIComponent(orderNumber(order))}`}><Headphones size={15}/>Contact support</Link>
      <Link className="po-faq" to="/return-policy">Shipping and returns</Link>
    </section></aside></div>
    <dialog ref={returnDialog} className="po-track-dialog po-return-dialog" aria-labelledby="po-return-title"
      onCancel={(event) => { if (returnBusy) event.preventDefault(); }}>
      <button type="button" aria-label="Close return request" disabled={returnBusy} onClick={() => returnDialog.current.close()}><X size={20}/></button>
      <h2 id="po-return-title">Request a return</h2>
      <form onSubmit={submitReturn}>
        <label htmlFor="po-return-reason">Reason for returning order #{orderNumber(order)}</label>
        <textarea id="po-return-reason" name="reason" rows={4} maxLength={1000} required disabled={returnBusy} />
        {returnError && <p role="alert">{returnError}</p>}
        <button className="po-primary" type="submit" disabled={returnBusy}>{returnBusy ? "Submitting…" : "Submit return request"}</button>
      </form>
    </dialog>
    <dialog ref={dialog} onClose={()=>setTrackingOpen(false)} className="po-track-dialog"><button aria-label="Close shipment details" onClick={()=>dialog.current.close()}><X size={20}/></button><Truck size={30}/><h2>Shipment status</h2><p>{statusLabel(order.status)}</p><p>Tracking number: <strong>{order.shipment?.awb || order.trackingId}</strong></p>{order.shipment?.awb && <CourierStatus orderId={order._id} active={trackingOpen} />}<p>{preview?'This tracking information is sample data.':'Use this tracking number with your courier. Contact support for help with shipment updates.'}</p></dialog>
  </main>;
}
