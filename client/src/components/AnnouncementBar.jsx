import React, {useEffect, useState} from 'react';
import axios from 'axios';
import {URL} from '../Common/api';

// Active announcements from Admin › Storefront content › Announcement.
// The API already filters by status "active" and the start/end dates.
export function useAnnouncements(){
 const [items,setItems]=useState([]);
 useEffect(()=>{
  const controller=new AbortController();
  axios.get(`${URL}/public/announcements`,{signal:controller.signal,timeout:10000})
   .then(({data})=>{
    const list=(data?.data?.marquee||[])
     .map(item=>typeof item==='string'?{content:item}:item||{})
     .filter(item=>String(item.content||'').trim());
    setItems(list);
    // Load a custom Google font when the admin pasted a font link.
    list.forEach(item=>{
     if(!item.useGoogleFont||!item.googleFontLink||!/^https:\/\/fonts\.googleapis\.com\//.test(item.googleFontLink))return;
     const id=`announcement-font-${btoa(item.googleFontLink).slice(0,12)}`;
     if(document.getElementById(id))return;
     const link=document.createElement('link');link.id=id;link.rel='stylesheet';link.href=item.googleFontLink;document.head.appendChild(link);
    });
   })
   .catch(()=>{});
  return()=>controller.abort();
 },[]);
 return items;
}

// Thin scrolling strip pinned to the top of the storefront, above the floating navbar.
// Several announcements rotate one at a time, each for one full scroll.
export default function AnnouncementBar({items}){
 const [index,setIndex]=useState(0);
 useEffect(()=>{
  setIndex(0);
  if(items.length<=1)return;
  const timer=setInterval(()=>setIndex(i=>(i+1)%items.length),30000);
  return()=>clearInterval(timer);
 },[items]);
 const current=items[index];
 if(!current)return null;
 return <div className="site-announcement" role="region" aria-label="Announcement" style={{backgroundColor:current.bgColor||'#0d100c'}}>
  <div key={index} className="site-announcement-track">
   <span style={{color:current.fontColor||'#a3ff12',fontFamily:current.fontFamily||undefined,fontSize:current.fontSize?`${Math.min(Number(current.fontSize),18)}px`:undefined}}>
    {current.content}
   </span>
  </div>
 </div>;
}
