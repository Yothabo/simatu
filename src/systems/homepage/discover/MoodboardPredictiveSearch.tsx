import React from 'react';
import './moodboard-search.css';
type Product={id:string;name:string;category?:string;categorySlug?:string;subcategory?:string;subcategorySlug?:string;brand?:string;image_url?:string|null;price?:number};
type Props={query:string;loading?:boolean;error?:string;categories?:string[];products?:Product[];onCategorySelect?:(category:string)=>void;onProductSelect?:(product:Product)=>void;emptyMessage?:string;ariaLabel?:string;className?:string};
export default function MoodboardPredictiveSearch({query,loading=false,error='',categories=[],products=[],onCategorySelect,onProductSelect,emptyMessage='No matches yet. Try a product or category.',ariaLabel='Predictive search suggestions',className=''}:Props){
 if(!query.trim())return null;
 const hasResults=categories.length||products.length;
 return <div className={"kinetic-moodboard__search-results "+className} role="listbox" aria-label={ariaLabel}>
 {loading&&<div className="kinetic-moodboard__search-status">Searching products and services…</div>}
 {!loading&&error&&<div className="kinetic-moodboard__search-status">{error}</div>}
 {!loading&&!error&&!hasResults&&<div className="kinetic-moodboard__search-status">{emptyMessage}</div>}
 {categories.length>0&&<div className="kinetic-moodboard__suggestion-group"><div className="kinetic-moodboard__suggestion-heading">CATEGORIES</div>{categories.map(c=><button type="button" className="kinetic-moodboard__suggestion kinetic-moodboard__suggestion-button" key={c} onClick={()=>onCategorySelect?.(c)}><span className="kinetic-moodboard__suggestion-icon">⌕</span><span className="kinetic-moodboard__suggestion-text"><span className="kinetic-moodboard__suggestion-name">{c}</span><span className="kinetic-moodboard__suggestion-detail">Browse category</span></span></button>)}</div>}
 {products.length>0&&<div className="kinetic-moodboard__suggestion-group"><div className="kinetic-moodboard__suggestion-heading">PRODUCTS</div>{products.map(p=><button type="button" className="kinetic-moodboard__result" key={p.id} onClick={()=>onProductSelect?.(p)} aria-label={'Open '+p.name} style={{width:'100%',textAlign:'left',border:0,background:'transparent',color:'inherit',font:'inherit',cursor:'pointer'}}>{p.image_url?<img className="kinetic-moodboard__result-image" src={p.image_url} alt=""/>:<div className="kinetic-moodboard__result-image"/>}<div className="kinetic-moodboard__result-meta"><div className="kinetic-moodboard__result-name">{p.name}</div><div className="kinetic-moodboard__result-store">{p.category}{p.subcategory?' / '+p.subcategory:''}</div></div><div className="kinetic-moodboard__result-price">{Number(p.price||0).toLocaleString('en-ZA',{style:'currency',currency:'ZAR'})}</div></button>)}</div>}
 </div>;
}