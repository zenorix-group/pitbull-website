const image = name => name==='premium'?'/images/home/product-premium-original.png':`/images/home/${name}.jpg`;
const styles=[
 {name:'Product 4',art:'premium',category:'safety-shoes',eyebrow:'Safety shoes',description:'S1P / outdoor grip / daily movement',badge:'Best seller',type:'High Ankle Boots',rating:'S3 SRC'},
 {name:'Product 2',art:'executive',category:'safety-shoes',eyebrow:'Executive style',description:'Clean profile / client-facing teams',badge:'Executive',type:'Slip-on Shoes',rating:'S1P'},
 {name:'Product 3',art:'esd',category:'esd',eyebrow:'Electrical safety',description:'Static-control / light movement',badge:'ESD',type:'Low Ankle Boots',rating:'ESD Class 1'},
 {name:'Product 1',art:'sport',category:'safety-shoes',eyebrow:'Safety shoes',description:'S1P / outdoor grip / daily movement',badge:'Best seller',type:'High Ankle Boots',rating:'S3 SRC'},
];
export const previewCatalog=Array.from({length:24},(_,i)=>{
 const base=styles[i%3===0?(i===3?3:0):i%3];
 const extra=i>=18?[
  {art:'coverall',name:'FR coverall blue',category:'work-shoes',eyebrow:'Work wear',badge:'FR',description:'Flame-resistant worksite coverall'},
  {art:'uniform',name:'Jacket + trouser set',category:'work-shoes',eyebrow:'Work wear',badge:'Set',description:'Structured / site-ready workwear'},
  {art:'vest',name:'Multi-pocket safety vest',category:'ppe',eyebrow:'Safety vest',badge:'Hi-vis',description:'Reflective / site access control'},
  {art:'shirt',name:'High-visibility work shirt',category:'ppe',eyebrow:'Work wear',badge:'Hi-vis',description:'High-visibility everyday protection'},
  {art:'sport',name:'Sports safety footwear',category:'safety-shoes',eyebrow:'Safety shoes',badge:'Sports',description:'Comfort / grip / daily movement'},
  {art:'vest',name:'Site safety accessory vest',category:'accessories',eyebrow:'Accessories',badge:'Site ready',description:'Practical storage / high visibility'},
 ][i-18]:{};
 const footwear=!extra.category||['safety-shoes','esd'].includes(extra.category);
 return {...base,...extra,id:`preview-${i+1}`,image:image(extra.art||base.art),type:footwear?(extra.art==='sport'?'High Ankle Boots':base.type):'',rating:footwear?(extra.art==='sport'?'S3 SRC':base.rating):'',sizes:footwear?['38','39','40','41','42','43','44','45']:[],preview:true,price:null,...(i===0?{name:'PB3 Performance S3',image:'/images/product/side.png',productPage:'/product/pb3-performance-s3',type:'Low Ankle Boots',description:'Lightweight protection / long-shift comfort'}:{})};
});

export function normalizeProduct(product,getImageUrl){
 const categoryName=typeof product.category==='object'?product.category?.name:product.category||'';
 const text=`${product.name||''} ${categoryName} ${product.description||''}`.toLowerCase();
 const attributes=product.attributes||[];
 const attributeText=attributes.map(a=>`${a.name} ${a.value}`).join(' ').toLowerCase();
 const category=/\besd\b|electrical/.test(text)?'esd':/accessor/.test(text)?'accessories':/vest|ppe|helmet/.test(text)?'ppe':/work.?wear|coverall|uniform|jacket|trouser|shirt/.test(text)?'work-shoes':'safety-shoes';
 const type=/slip.?on|executive|formal/.test(text)?'Slip-on Shoes':/high.?ankle|high.?top/.test(text+' '+attributeText)?'High Ankle Boots':/low.?ankle|low.?top/.test(text+' '+attributeText)?'Low Ankle Boots':'';
 const rating=/esd/.test(attributeText)?'ESD Class 1':/s3\s*src/.test(attributeText)?'S3 SRC':/s1p/.test(attributeText)?'S1P':'';
 const sizes=attributes.filter(a=>/size|eu/i.test(a.name)).flatMap(a=>String(a.value).match(/\b(?:3[8-9]|4[0-5])\b/g)||[]);
 return {id:product._id,name:product.name,description:product.description||'Engineered for better safety.',image:getImageUrl(product.imageURL),category,eyebrow:categoryName||({esd:'Electrical safety',ppe:'PPE','work-shoes':'Work wear',accessories:'Accessories'}[category]||'Safety shoes'),badge:product.offer?'Special offer':category==='esd'?'ESD':'PITBULL',type,rating,sizes,price:Number.isFinite(Number(product.price))?Number(product.price):null,preview:false,raw:product};
}
