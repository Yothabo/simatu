import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useGlobalCart } from '../../../shared/cart/CartContext';
import MarketplaceProductMoodboard from '../discover/MarketplaceProductMoodboard';
import { getMarketById, getSubcategories } from '../discover/discovery-taxonomy';
import { getFashionMockProducts } from '../discover/marketplace-fashion-mock';

type Product = { id:string; name:string; description?:string|null; price?:number; image_url?:string|null; brand?:string; sku?:string|null; variants?:Array<{id:string;sku:string;name?:string;price:number;options?:Record<string,unknown>}>; attributes?:Array<{label:string;data_type:string;unit?:string|null;value:unknown}>; storefront?:string; marketplace_subcategory_id?:string|null; category?:string; subcategory?:string };
export default function MarketplaceProductDiscoveryPage(){
 const {categoryId='',subcategoryId=''}=useParams();
 const navigate=useNavigate();
 const location=useLocation();
 const {addToCart}=useGlobalCart();
 const market=getMarketById(categoryId);
 const subcategory=getSubcategories(categoryId).find(s=>s.id===subcategoryId);
 const state=location.state as {discovery?:any;subcategory?:any}|null;
 const categoryLabel=state?.discovery?.category||market?.category||'Discover';
 const subcategoryLabel=state?.subcategory?.title||subcategory?.title||subcategoryId;
 const fallbackImage=state?.subcategory?.image||subcategory?.image||market?.image;
 const [products,setProducts]=useState<Product[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const marketplaceCategorySlug=categoryId==='spaces'?'home-living':categoryId;
 const [taxonomy,setTaxonomy]=useState<Array<{id:string;slug:string;category_slug:string}>>([]);
 useEffect(()=>{let cancelled=false;fetch('/api/marketplace-subcategories',{headers:{Accept:'application/json'}}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Taxonomy unavailable');return Array.isArray(d.subcategories)?d.subcategories:[]}).then(d=>{if(!cancelled)setTaxonomy(d)}).catch(()=>{});return()=>{cancelled=true}},[]);
 useEffect(()=>{let cancelled=false;setLoading(true);Promise.all([fetch('/api/products?scope=marketplace',{headers:{Accept:'application/json'}}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Products unavailable');return Array.isArray(d.products)?d.products:[]}),fetch('/api/marketplace-products',{headers:{Accept:'application/json'}}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Catalogue unavailable');return Array.isArray(d.products)?d.products:[]})]).then(([storeProducts,independent])=>{if(cancelled)return;const mappedStore=storeProducts.filter((p:any)=>p&&p.is_active!==false&&typeof p.storefront==='string').map((p:any)=>({...p,price:Number(p.price)}));const mappedIndependent=independent.filter((p:any)=>p&&p.is_active!==false&&p.marketplace_visible===true&&typeof p.id==='string').map((p:any)=>({...p,price:Number(p.price),marketplace_subcategory_id:p.marketplace_subcategory_id}));setProducts([...mappedStore,...mappedIndependent]);setError('')}).catch(e=>{if(!cancelled)setError(e instanceof Error?e.message:'Unable to load products')}).finally(()=>{if(!cancelled)setLoading(false)});return()=>{cancelled=true}},[]);
 const taxonomyId=useMemo(()=>taxonomy.find(t=>t.category_slug===marketplaceCategorySlug&&t.slug===subcategoryId)?.id||null,[taxonomy,marketplaceCategorySlug,subcategoryId]);
 const scoped=useMemo(()=>{const apiProducts=taxonomyId?products.filter(p=>p.marketplace_subcategory_id===taxonomyId):[];if(apiProducts.length)return apiProducts;if(categoryId!=='fashion')return [];return getFashionMockProducts(subcategoryId);},[products,taxonomyId,categoryId,subcategoryId]);
 return <main className="marketplace-product-discovery-page" style={{position:'relative',minHeight:'100dvh',height:'100dvh',overflow:'hidden',background:'#111',color:'#f4f1ec'}}>
 <header style={{position:'absolute',zIndex:20,top:0,left:0,right:0,display:'flex',alignItems:'center',gap:12,padding:'max(16px,env(safe-area-inset-top)) 18px 14px',background:'linear-gradient(180,rgba(17,17,17,.82),transparent)'}}>
 <button type="button" onClick={()=>navigate('/discover/'+categoryId,{state:{discovery:state?.discovery}})} aria-label="Back to category" style={{width:42,height:42,border:'1px solid rgba(255,255,255,.25)',borderRadius:'50%',background:'rgba(0,0,0,.2)',color:'white',fontSize:20}}>←</button>
 <div style={{minWidth:0}}><div style={{fontSize:10,letterSpacing:'.14em',textTransform:'uppercase',opacity:.65}}>{categoryLabel}</div><h1 style={{fontSize:22,fontWeight:500,lineHeight:1.2,margin:0}}>{subcategoryLabel}</h1></div>
 <span style={{marginLeft:'auto',fontSize:12,opacity:.65}}>{scoped.length} products</span>
 </header>
 <div style={{position:'absolute',inset:'0',paddingTop:70}}>
 <MarketplaceProductMoodboard products={scoped} categoryLabel={categoryLabel} subcategoryLabel={subcategoryLabel} onAddToCart={(product,variant,quantity)=>{const price=variant?.price??product.price;if(typeof price!=='number'){toast.error('Price unavailable');return;}addToCart({id:product.id,variantId:variant?.id,variantName:variant?.name,variantOptions:variant?.options||null,name:product.name+(variant?.name?' · '+variant.name:''),price:'R '+price.toFixed(2),placeholderColor:'bg-[var(--sf-surface-soft)]',image_url:product.image_url??null,description:product.description??null,category:categoryLabel,storefront:'marketplace',storeName:'Simatu Marketplace',size:null,quantity});toast.success(quantity+' × '+product.name+' added to cart')}}/>
 </div>
 {loading&&<div role="status" style={{position:'absolute',zIndex:10,bottom:24,left:0,right:0,textAlign:'center',color:'rgba(255,255,255,.7)'}}>Loading products…</div>}
 {error&&<div role="alert" style={{position:'absolute',zIndex:10,bottom:24,left:0,right:0,textAlign:'center',color:'#fff'}}>{error}</div>}
 </main>;
}
