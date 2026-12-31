import React from 'react';
import './moodboard-search.css';
type Props={query:string;categories?:string[];onCategorySelect?:(category:string)=>void;emptyMessage?:string;ariaLabel?:string;className?:string};
export default function MoodboardPredictiveSearch({query,categories=[],onCategorySelect,emptyMessage='No matching categories or subcategories.',ariaLabel='Category and subcategory suggestions',className=''}:Props){
 if(!query.trim())return null;
 const hasResults=categories.length;
 return <div className={"kinetic-moodboard__search-results "+className} role="listbox" aria-label={ariaLabel}>
 {!hasResults&&<div className="kinetic-moodboard__search-status">{emptyMessage}</div>}
 {categories.length>0&&<div className="kinetic-moodboard__suggestion-group"><div className="kinetic-moodboard__suggestion-heading">CATEGORIES</div>{categories.map(c=><button type="button" className="kinetic-moodboard__suggestion kinetic-moodboard__suggestion-button" key={c} onClick={()=>onCategorySelect?.(c)}><span className="kinetic-moodboard__suggestion-icon">⌕</span><span className="kinetic-moodboard__suggestion-text"><span className="kinetic-moodboard__suggestion-name">{c}</span><span className="kinetic-moodboard__suggestion-detail">Browse category</span></span></button>)}</div>}

 </div>;
}