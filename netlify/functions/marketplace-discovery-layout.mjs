import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';
const pool=new Pool({connectionString:runtimeDatabaseUrl(),ssl:marketplaceDbSsl(),max:2,idleTimeoutMillis:10000,connectionTimeoutMillis:10000});
const json=(data,status=200,headers={})=>Response.json(data,{status,headers});
const defaults=[{key:'recommended',label:'Recommended',row:0,column:0,rows:4,columns:4,enabled:true},{key:'popular',label:'Popular',row:0,column:4,rows:4,columns:4,enabled:true},{key:'new_arrivals',label:'New Arrivals',row:4,column:0,rows:4,columns:4,enabled:true},{key:'explore',label:'Explore',row:4,column:4,rows:4,columns:4,enabled:true}];
const clamp=(n)=>Math.max(0,Math.min(1,n||0));
const norm=(n,max)=>max>0?clamp(n/max):0;
function choose(candidates,zone,settings,claimed){
 const pool=candidates.filter(c=>!claimed.has(c.key)&&(zone.key==='new_arrivals'?c.daysSincePublished!=null&&c.daysSincePublished<=settings.newArrivalsDays:zone.key==='popular'?(c.unitsSold||c.purchases)>0:zone.key==='explore'?c.impressions<=Math.max(settings.minimumImpressions*3,30):true));
 const maxPurchase=Math.max(1,...pool.map(c=>c.purchases));
 const scored=pool.map(c=>({c,score:clamp(norm(c.purchases,maxPurchase)*settings.weights.purchase+clamp(c.purchases/Math.max(1,c.clicks))*settings.weights.conversion+clamp((c.saves+c.clicks)/Math.max(1,c.impressions))*settings.weights.engagement+c.recency*settings.weights.recency+clamp(1-c.impressions/Math.max(1,settings.minimumImpressions*3))*settings.weights.underexposure+settings.weights.diversity)})).sort((a,b)=>zone.key==='popular'?(b.c.unitsSold||b.c.purchases)-(a.c.unitsSold||a.c.purchases)||b.score-a.score:zone.key==='new_arrivals'?a.c.daysSincePublished-b.c.daysSincePublished||b.score-a.score:zone.key==='explore'?a.c.impressions-b.c.impressions||b.score-a.score:b.score-a.score);
 const selected=[],cats=new Map();
 for(const {c} of scored){const count=cats.get(c.categorySlug)||0;if(count>=settings.maxPerCategory)continue;selected.push(c);cats.set(c.categorySlug,count+1);if(selected.length>=zone.rows*zone.columns)break;}
 selected.forEach(c=>claimed.add(c.key));return selected;
}
export default async request=>{
 if(request.method!=='GET')return json({error:'Method not allowed.'},405);
 try{
  const [settingResult,categoryResult,subcategoryResult,metricResult,productResult]=await Promise.all([
   pool.query('SELECT zones,weights,refresh_minutes,new_arrivals_days,minimum_impressions,max_per_category,max_per_store,is_enabled FROM public.marketplace_discovery_engine_settings WHERE id=TRUE'),
   pool.query(`SELECT c.id,c.slug,c.name,c.sort_order,media.jpeg_path FROM public.marketplace_categories c LEFT JOIN public.marketplace_content_media media ON media.id=c.image_media_id AND media.retired_at IS NULL WHERE c.is_active IS TRUE AND c.publication_status='published' AND c.audience_policy='general' ORDER BY c.sort_order`),
   pool.query(`SELECT s.id,s.slug,s.name,s.sort_order,c.slug category_slug,c.name category_name,media.jpeg_path FROM public.marketplace_subcategories s JOIN public.marketplace_categories c ON c.id=s.marketplace_category_id LEFT JOIN public.marketplace_content_media media ON media.id=s.image_media_id AND media.retired_at IS NULL WHERE s.is_active IS TRUE AND s.publication_status='published' AND c.is_active IS TRUE AND c.publication_status='published' AND c.audience_policy='general' ORDER BY c.sort_order,s.sort_order`),
   pool.query(`SELECT tile_key,SUM(impressions)::int impressions,SUM(clicks)::int clicks,SUM(saves)::int saves,SUM(purchases)::int purchases,SUM(units_sold)::int units_sold,SUM(revenue)::numeric revenue FROM public.marketplace_discovery_metrics_daily WHERE metric_date>=CURRENT_DATE-30 GROUP BY tile_key`),
   pool.query(`SELECT c.slug category_slug,s.slug subcategory_slug,COUNT(*)::int recent_count,MAX(p.created_at) newest FROM public.marketplace_products p JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id JOIN public.marketplace_subcategories s ON s.id=p.marketplace_subcategory_id WHERE p.is_active IS TRUE AND p.marketplace_visible IS TRUE AND c.is_active IS TRUE AND c.publication_status='published' AND c.audience_policy='general' AND s.is_active IS TRUE AND s.publication_status='published' AND p.created_at>=CURRENT_DATE-180 GROUP BY c.slug,s.slug`)
  ]);
  const settingsRow=settingResult.rows[0]||{},settings={zones:settingsRow.zones||defaults,weights:settingsRow.weights||{purchase:.28,conversion:.2,engagement:.12,recency:.12,underexposure:.16,diversity:.12},newArrivalsDays:settingsRow.new_arrivals_days||30,minimumImpressions:settingsRow.minimum_impressions??10,maxPerCategory:settingsRow.max_per_category||4,maxPerStore:settingsRow.max_per_store||4,enabled:settingsRow.is_enabled??true};
  const metrics=new Map(metricResult.rows.map(m=>[m.tile_key,m])),recent=new Map(productResult.rows.map(p=>[p.category_slug+'-'+p.subcategory_slug,p]));
  const candidates=[];
  for(const c of categoryResult.rows){if(!c.jpeg_path)continue;const m=metrics.get(c.slug)||{};candidates.push({key:c.slug,categorySlug:c.slug,subcategorySlug:'',impressions:m.impressions||0,clicks:m.clicks||0,saves:m.saves||0,purchases:m.purchases||0,unitsSold:m.units_sold||0,daysSincePublished:null,recency:0});}
  for(const s of subcategoryResult.rows){if(!s.jpeg_path)continue;const key=s.category_slug+'-'+s.slug,m=metrics.get(key)||{},p=recent.get(key);let daysSincePublished=null,recency=0;if(p?.newest){daysSincePublished=Math.floor((Date.now()-new Date(p.newest).getTime())/86400000);recency=clamp(1-daysSincePublished/settings.newArrivalsDays);}candidates.push({key,categorySlug:s.category_slug,subcategorySlug:s.slug,impressions:m.impressions||0,clicks:m.clicks||0,saves:m.saves||0,purchases:m.purchases||0,unitsSold:m.units_sold||0,daysSincePublished,recency});}
  const claimed=new Set(),selected={};if(settings.enabled)for(const zone of settings.zones.filter(z=>z.enabled))selected[zone.key]=choose(candidates,zone,settings,claimed);
  const grid=Array(64).fill(null),used=new Set();
  for(const zone of settings.zones.filter(z=>z.enabled)){const list=selected[zone.key]||[];let index=0;for(let r=zone.row;r<zone.row+zone.rows;r++)for(let col=zone.column;col<zone.column+zone.columns;col++){if(index>=list.length)continue;const candidate=list[index++];const slot=r*8+col;if(used.has(candidate.key))continue;grid[slot]=candidate.key;used.add(candidate.key);}}
  const remaining=candidates.filter(c=>!used.has(c.key)).sort((a,b)=>a.impressions-b.impressions||a.key.localeCompare(b.key));let next=0;for(let i=0;i<grid.length;i++)if(!grid[i]&&remaining[next])grid[i]=remaining[next++].key;
  return json({layout:grid,zones:settings.zones,selection:Object.fromEntries(Object.entries(selected).map(([k,v])=>[k,v.map(c=>c.key)]))},200,{'Cache-Control':'public,max-age=15,s-maxage=60'});
 }catch(e){console.error('[marketplace-discovery-layout] failure',e?.code||e?.message);return json({error:'Discovery layout unavailable.'},500);}
};
