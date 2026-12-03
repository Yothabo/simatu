import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiRefreshCw, FiSave, FiSettings } from 'react-icons/fi';
import { DEFAULT_DISCOVERY_SETTINGS, DEFAULT_DISCOVERY_ZONES, type DiscoverySettings, type DiscoveryZone, validateDiscoveryZones } from '../../../systems/homepage/discover/discovery-engine';

const positions = [
  {label:'Top left',row:0,column:0},{label:'Top right',row:0,column:4},
  {label:'Bottom left',row:4,column:0},{label:'Bottom right',row:4,column:4},
];
const zoneColors: Record<string,string> = {recommended:'#dce7f2',popular:'#dce9dd',new_arrivals:'#f2e4cc',explore:'#e8deef'};
const labels: Record<string,string> = {recommended:'Recommended',popular:'Popular',new_arrivals:'New Arrivals',explore:'Explore'};
type Props={accessToken?:string};
type DiscoveryProduct = {
 id:string; name:string; sku:string; description:string; image_url:string; price:number; supplier_cost:number|null;
 category_slug:string; marketplace_subcategory_id:string; is_active:boolean; marketplace_visible:boolean;
 sort_order:number; is_featured:boolean; is_recommended:boolean; variants:any[]; attributes:any[];
};
export default function MarketplaceDiscoveryIntelligence({accessToken}:Props){
 const [settings,setSettings]=useState<DiscoverySettings>(DEFAULT_DISCOVERY_SETTINGS);
 const [products,setProducts]=useState<DiscoveryProduct[]>([]);
 const [productsLoading,setProductsLoading]=useState(false);
 const [productSaving,setProductSaving]=useState<string|null>(null);
 const [productError,setProductError]=useState('');
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const requestHeaders=useMemo(()=>({Accept:'application/json',...(accessToken?{Authorization:'Bearer '+accessToken}:{})}),[accessToken]);
 const load=useCallback(async()=>{
  setLoading(true);setError('');setNotice('');
  try{const res=await fetch('/api/admin-marketplace-discovery-intelligence',{headers:requestHeaders});const data=await res.json();if(!res.ok)throw new Error(data.error||'Unable to load intelligence settings.');setSettings({...DEFAULT_DISCOVERY_SETTINGS,...data.settings, zones:Array.isArray(data.settings?.zones)?data.settings.zones:DEFAULT_DISCOVERY_ZONES});}
  catch(e){setError(e instanceof Error?e.message:'Unable to load settings.');}
  finally{setLoading(false);}
 },[requestHeaders]);
 useEffect(()=>{void load();},[load]);
 const loadProducts=useCallback(async()=>{
  setProductsLoading(true);setProductError('');
  try{
   const res=await fetch('/api/marketplace-products?scope=admin',{headers:requestHeaders,cache:'no-store'});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error||'Unable to load marketplace products.');
   setProducts(Array.isArray(data.products)?data.products:[]);
  }catch(e){setProductError(e instanceof Error?e.message:'Unable to load marketplace products.');}
  finally{setProductsLoading(false);}
 },[requestHeaders]);
 useEffect(()=>{void loadProducts();},[loadProducts]);
 const updateProductFlag=async(product:DiscoveryProduct,flag:'is_featured'|'is_recommended')=>{
  const next={...product,[flag]:!product[flag]};
  setProductSaving(product.id);setProductError('');
  try{
   const res=await fetch('/api/marketplace-products',{method:'PATCH',headers:{...requestHeaders,'Content-Type':'application/json'},body:JSON.stringify({
    id:product.id,name:product.name,sku:product.sku,description:product.description||'',image_url:product.image_url,
    price:Number(product.price),supplier_cost:product.supplier_cost,category_slug:product.category_slug,
    subcategory_id:product.marketplace_subcategory_id,variants:product.variants||[],attributes:(product.attributes||[]).map(a=>({
     key:a.attribute_key,label:a.label,data_type:a.data_type,unit:a.unit,validation:a.validation,required:a.is_required,
     sort_order:a.sort_order,is_active:a.is_active,value:a.value
    })),is_active:product.is_active,marketplace_visible:product.marketplace_visible,sort_order:product.sort_order,
    is_featured:next.is_featured,is_recommended:next.is_recommended
   })});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error||'Product discovery flags could not be saved.');
   setProducts(items=>items.map(item=>item.id===product.id?next:item));
  }catch(e){setProductError(e instanceof Error?e.message:'Product discovery flags could not be saved.');}
  finally{setProductSaving(null);}
 };
 const updateZone=(key:string,position:string)=>{
  const p=positions.find(x=>x.label===position);if(!p)return;
  setSettings(s=>({...s,zones:s.zones.map(z=>z.key===key?{...z,row:p.row,column:p.column}:z)}));
 };
 const updateWeight=(key:keyof DiscoverySettings['weights'],value:number)=>{
  setSettings(s=>{const next={...s.weights,[key]:value};const others=Object.keys(next).filter(k=>k!==key) as Array<keyof typeof next>;const remaining=Math.max(0,1-value);const sum=others.reduce((n,k)=>n+next[k],0);others.forEach(k=>next[k]=sum?next[k]*remaining/sum:remaining/others.length);return {...s,weights:next};});
 };
 const zoneError=validateDiscoveryZones(settings.zones);
 const save=async()=>{
  if(zoneError){setError(zoneError);return;}
  setSaving(true);setError('');setNotice('');
  try{const res=await fetch('/api/admin-marketplace-discovery-intelligence',{method:'PUT',headers:{...requestHeaders,'Content-Type':'application/json'},body:JSON.stringify({settings})});const data=await res.json();if(!res.ok)throw new Error(data.error||'Save failed.');setNotice('Discovery intelligence settings saved.');}
  catch(e){setError(e instanceof Error?e.message:'Save failed.');}
  finally{setSaving(false);}
 };
 const weights=[['purchase','Purchases'],['conversion','Conversion'],['engagement','Engagement'],['recency','Recency'],['underexposure','Underexposure'],['diversity','Category diversity']] as const;
 return <section className="flex flex-col gap-5 rounded-2xl border p-4" style={{borderColor:'var(--admin-border-subtle)',background:'var(--admin-surface)'}}>
  <header className="flex items-start justify-between gap-3"><div className="flex flex-col gap-1"><h2 className="m-0 flex items-center gap-2 text-lg font-semibold" style={{color:'var(--admin-text-primary)'}}><FiSettings/> Discovery Intelligence</h2><p className="m-0 text-sm" style={{color:'var(--admin-text-secondary)'}}>Configure discovery zones and selection signals. This preview is administrative only and does not change the public moodboard styling.</p></div><button onClick={()=>void load()} disabled={loading} className="rounded-lg border p-2" aria-label="Reload settings"><FiRefreshCw/></button></header>
  {loading?<p className="text-sm">Loading intelligence settings…</p>:<>
   <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <div className="flex flex-col gap-2"><h3 className="m-0 text-sm font-semibold">Zone placement preview</h3><div className="grid grid-cols-8 gap-[2px] aspect-square w-full max-w-[360px] rounded-lg overflow-hidden border" aria-label="8 by 8 discovery zone preview">{Array.from({length:64},(_,i)=>{const row=Math.floor(i/8),column=i%8,zone=settings.zones.find(z=>row>=z.row&&row<z.row+z.rows&&column>=z.column&&column<z.column+z.columns);return <div key={i} title={zone?labels[zone.key]:'Unassigned'} style={{background:zone?zoneColors[zone.key]:'#e5e5e5',border:'1px solid rgba(0,0,0,.035)'}}/>})}</div><p className="m-0 text-xs" style={{color:'var(--admin-text-secondary)'}}>Colors exist only in this admin preview. Public tiles retain their current appearance.</p></div>
    <div className="flex flex-col gap-3"><h3 className="m-0 text-sm font-semibold">Zone positions</h3>{settings.zones.map(zone=><div key={zone.key} className="flex flex-col gap-1"><label className="text-sm font-medium">{labels[zone.key]}</label><select value={positions.find(p=>p.row===zone.row&&p.column===zone.column)?.label||'Top left'} onChange={e=>updateZone(zone.key,e.target.value)} className="rounded-lg border px-3 py-2 text-sm" style={{background:'var(--admin-surface)',color:'var(--admin-text-primary)',borderColor:'var(--admin-border-subtle)'}}>{positions.map(p=><option key={p.label} value={p.label}>{p.label}</option>)}</select></div>)}</div>
   </div>
   {zoneError&&<p className="text-sm text-red-600">{zoneError}</p>}
   <div className="flex flex-col gap-3 border-t pt-4" style={{borderColor:'var(--admin-border-subtle)'}}><h3 className="m-0 text-sm font-semibold">Scoring intelligence</h3><p className="m-0 text-xs" style={{color:'var(--admin-text-secondary)'}}>Signals are weighted; total weight is normalized to 100% as you adjust any signal.</p>{weights.map(([key,label])=><div key={key} className="grid grid-cols-[1fr_64px] items-center gap-2"><label className="text-sm">{label}</label><span className="text-right text-sm tabular-nums">{Math.round(settings.weights[key]*100)}%</span><input className="col-span-2 w-full accent-current" type="range" min={0} max={1} step={.01} value={settings.weights[key]} onChange={e=>updateWeight(key,Number(e.target.value))}/></div>)}</div>
   <div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1 text-sm">Refresh interval (minutes)<input type="number" min={15} max={1440} value={settings.refreshMinutes} onChange={e=>setSettings(s=>({...s,refreshMinutes:Number(e.target.value)}))} className="rounded-lg border px-3 py-2" /></label><label className="flex flex-col gap-1 text-sm">New arrivals window (days)<input type="number" min={1} max={180} value={settings.newArrivalsDays} onChange={e=>setSettings(s=>({...s,newArrivalsDays:Number(e.target.value)}))} className="rounded-lg border px-3 py-2"/></label><label className="flex flex-col gap-1 text-sm">Minimum impressions<input type="number" min={0} max={100000} value={settings.minimumImpressions} onChange={e=>setSettings(s=>({...s,minimumImpressions:Number(e.target.value)}))} className="rounded-lg border px-3 py-2"/></label><label className="flex flex-col gap-1 text-sm">Maximum items per category<input type="number" min={1} max={16} value={settings.maxPerCategory} onChange={e=>setSettings(s=>({...s,maxPerCategory:Number(e.target.value)}))} className="rounded-lg border px-3 py-2"/></label><label className="flex flex-col gap-1 text-sm">Maximum items per store<input type="number" min={1} max={16} value={settings.maxPerStore} onChange={e=>setSettings(s=>({...s,maxPerStore:Number(e.target.value)}))} className="rounded-lg border px-3 py-2"/></label><label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={settings.enabled} onChange={e=>setSettings(s=>({...s,enabled:e.target.checked}))}/> Enable discovery engines</label></div>
   <div className="flex flex-wrap items-center justify-between gap-2"><div className="text-sm">{error&&<span className="text-red-600">{error}</span>}{notice&&<span className="text-green-700">{notice}</span>}</div><button onClick={()=>void save()} disabled={saving||loading||Boolean(zoneError)} className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" style={{background:'var(--admin-accent,#222)'}}><FiSave/>{saving?'Saving…':'Save intelligence'}</button></div>
  </>}
  <details className="border-t pt-4" style={{borderColor:'var(--admin-border-subtle)'}}>
   <summary className="cursor-pointer text-sm font-semibold">Product section assignments</summary>
   <p className="mt-2 text-xs" style={{color:'var(--admin-text-secondary)'}}>Assign products to Recommended and Featured. Trending and Popular are calculated from actual sales and product engagement; New Arrivals uses the publication date.</p>
   <div className="mt-3 flex items-center justify-between gap-2"><span className="text-xs">{products.length} marketplace products</span><button type="button" onClick={()=>void loadProducts()} disabled={productsLoading} className="rounded-lg border px-3 py-1.5 text-xs" style={{borderColor:'var(--admin-border-subtle)'}}>Refresh</button></div>
   {productError&&<p role="alert" className="text-sm text-red-600">{productError}</p>}
   {productsLoading?<p className="text-sm">Loading marketplace products…</p>:products.length===0?<p className="text-sm">No marketplace products are available to assign.</p>:<div className="mt-3 flex max-h-96 flex-col gap-2 overflow-y-auto">
    {products.map(product=><div key={product.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3" style={{borderColor:'var(--admin-border-subtle)'}}>
     <div className="min-w-0 flex-1"><p className="m-0 truncate text-sm font-medium">{product.name}</p><p className="m-0 text-xs" style={{color:'var(--admin-text-secondary)'}}>{product.category_slug} / {product.sku}</p></div>
     <div className="flex items-center gap-3 text-xs">
      <label className="flex items-center gap-1.5"><input type="checkbox" checked={product.is_recommended} disabled={productSaving===product.id} onChange={()=>void updateProductFlag(product,'is_recommended')}/> Recommended</label>
      <label className="flex items-center gap-1.5"><input type="checkbox" checked={product.is_featured} disabled={productSaving===product.id} onChange={()=>void updateProductFlag(product,'is_featured')}/> Featured</label>
     </div>
    </div>)}
   </div>}
  </details>
 </section>;
}
