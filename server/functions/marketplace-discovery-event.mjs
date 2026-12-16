import { Pool } from 'pg';
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

let pool;
function getPool(){
 if(!pool)pool=new Pool({connectionString:runtimeDatabaseUrl(),ssl:marketplaceDbSsl(),max:2,idleTimeoutMillis:10000,connectionTimeoutMillis:10000});
 return pool;
}
const json=(data,status=200,serverTiming='',extraHeaders={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store',...extraHeaders,...(serverTiming?{'Server-Timing':serverTiming}:{})}});
const slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Vercel supplies the trusted client address through proxy headers. Prefer
// x-real-ip; otherwise use the right-most valid x-forwarded-for entry, which
// is the address appended by the hosting proxy rather than a client prefix.
export function getClientIp(request) {
 const realIp=(request.headers.get('x-real-ip')||'').trim();
 if(isIP(realIp))return realIp;
 const forwarded=(request.headers.get('x-forwarded-for')||'').split(',');
 for(let index=forwarded.length-1;index>=0;index--){
  const candidate=forwarded[index].trim();
  if(isIP(candidate))return candidate;
 }
 return '';
}

// The keyed fingerprint is pseudonymous and rotates daily to prevent cross-day tracking.
export function createVisitorKey(request, now = new Date()) {
 const ip=getClientIp(request);
 const userAgent=(request.headers.get('user-agent')||'').slice(0,512);
 const secret=process.env.DISCOVERY_EVENT_HMAC_SECRET||process.env.SUPABASE_DB_RUNTIME_URL;
 if(!isIP(ip)||!secret)return null;
 const day=now.toISOString().slice(0,10);
 return createHmac('sha256',secret).update(`simatu-discovery-v1\0${day}\0${ip}\0${userAgent}`).digest('hex');
}

// Rate-limit identity is purpose-separated from the visitor fingerprint and never stores a raw IP.
export function createDiscoveryEventRateLimitKey(request, now = new Date()) {
 const ip=getClientIp(request);
 const secret=process.env.DISCOVERY_EVENT_HMAC_SECRET||process.env.SUPABASE_DB_RUNTIME_URL;
 if(!isIP(ip)||!secret)return null;
 const day=now.toISOString().slice(0,10);
 return createHmac('sha256',secret).update(`simatu-discovery-rate-v1\0${day}\0${ip}`).digest('hex');
}

export async function consumeDiscoveryEventRateLimit(query, fingerprint) {
 const result=await query(
  'SELECT allowed, remaining, reset_at FROM private.consume_marketplace_discovery_event_rate_limit($1)',
  [fingerprint],
 );
 const row=result.rows?.[0];
 const resetAt=new Date(row?.reset_at);
 const remaining=Number(row?.remaining);
 if(!row||typeof row.allowed!=='boolean'||!Number.isInteger(remaining)||remaining<0||Number.isNaN(resetAt.getTime())) {
  throw new Error('Discovery event rate-limit function returned an invalid result.');
 }
 return {allowed:row.allowed,remaining,resetAt};
}

export default async (request)=>{
 const handlerStartedAt=performance.now();
 if(request.method!=='POST')return json({error:'Method not allowed.'},405);
 const clientIp=getClientIp(request);
 if(!clientIp)return json({accepted:false},202,`handler;dur=${Math.round(performance.now()-handlerStartedAt)}`);
 const rateLimitKey=createDiscoveryEventRateLimitKey(request);
 if(!rateLimitKey)return json({error:'Discovery event protection is not configured.'},503);
 const visitorKey=createVisitorKey(request);
 if(!visitorKey)return json({error:'Discovery event protection is not configured.'},503);
 try{
  const pool=getPool();
  const rateLimit=await consumeDiscoveryEventRateLimit(pool.query.bind(pool),rateLimitKey);
  const retryAfter=Math.max(1,Math.ceil((rateLimit.resetAt.getTime()-Date.now())/1000));
  if(!rateLimit.allowed)return json({error:'Too many discovery events. Try again shortly.'},429,'',{ 'Retry-After':String(retryAfter), 'RateLimit-Limit':'60', 'RateLimit-Remaining':'0', 'RateLimit-Reset':String(Math.ceil(rateLimit.resetAt.getTime()/1000)) });
 }catch(e){
  console.error('[discovery-event] rate limit',e?.code||e?.message);
  return json({error:'Discovery event protection is temporarily unavailable.'},503);
 }
 let body;try{body=await request.json();}catch{return json({error:'Invalid JSON.'},400);}
 const batch=Array.isArray(body?.events)?body.events:null;
 if(batch){
  if(batch.length<1||batch.length>50)return json({error:'A batch must contain between 1 and 50 events.'},400);
  const events=[];
  for(const item of batch){
   const category=String(item?.category_slug||''),sub=String(item?.subcategory_slug||'');
   if(String(item?.event_type||'')!=='impression'||!slug.test(category)||sub&&!slug.test(sub))return json({error:'Invalid discovery impression batch.'},400);
   events.push({event_type:'impression',category_slug:category,subcategory_slug:sub,session_key:visitorKey});
  }
  try{
   const queryStartedAt=performance.now();
   const result=await getPool().query(`
    WITH input AS (
      SELECT * FROM jsonb_to_recordset($1::jsonb)
        AS e(event_type text,category_slug text,subcategory_slug text,session_key text)
    ),
    valid AS (
      SELECT i.event_type,i.category_slug,i.subcategory_slug,
             i.category_slug||CASE WHEN i.subcategory_slug='' THEN '' ELSE '-'||i.subcategory_slug END AS tile_key,
             i.session_key
      FROM input i
      JOIN public.marketplace_categories c
        ON c.slug=i.category_slug AND c.is_active IS TRUE
       AND c.publication_status='published' AND c.audience_policy='general'
      LEFT JOIN public.marketplace_subcategories s
        ON s.marketplace_category_id=c.id AND s.slug=i.subcategory_slug
       AND s.is_active IS TRUE AND s.publication_status='published'
      WHERE i.subcategory_slug='' OR s.id IS NOT NULL
    ),
    inserted AS (
      INSERT INTO public.marketplace_discovery_events
        (event_type,tile_key,category_slug,subcategory_slug,session_key,event_day)
      SELECT event_type,tile_key,category_slug,subcategory_slug,session_key,CURRENT_DATE
      FROM valid
      ON CONFLICT DO NOTHING
      RETURNING tile_key,category_slug,subcategory_slug
    ),
    aggregated AS (
      SELECT tile_key,category_slug,subcategory_slug,COUNT(*)::int AS impressions
      FROM inserted
      GROUP BY tile_key,category_slug,subcategory_slug
    ),
    metric_write AS (
      INSERT INTO public.marketplace_discovery_metrics_daily
        (metric_date,tile_key,category_slug,subcategory_slug,impressions,clicks,saves)
      SELECT CURRENT_DATE,tile_key,category_slug,subcategory_slug,impressions,0,0
      FROM aggregated
      ON CONFLICT(metric_date,tile_key) DO UPDATE
        SET impressions=public.marketplace_discovery_metrics_daily.impressions+EXCLUDED.impressions
      RETURNING tile_key
    )
    SELECT COUNT(*)::int AS accepted FROM inserted
   `,[JSON.stringify(events)]);
   const queryDurationMs=Math.round(performance.now()-queryStartedAt);
   return json({accepted:result.rows[0]?.accepted||0},202,`db;dur=${queryDurationMs}, handler;dur=${Math.round(performance.now()-handlerStartedAt)}`);
  }catch(e){console.error('[discovery-event] batch write',e?.code||e?.message);return json({error:'Discovery impressions could not be recorded.'},500);}
 }
 const type=String(body?.event_type||''),category=String(body?.category_slug||''),sub=String(body?.subcategory_slug||''),product=body?.product_id?String(body.product_id):null;
 if(!['impression','click','save'].includes(type))return json({error:'Unsupported event. Purchase events are only recorded by trusted checkout.'},400);
 if(!slug.test(category)||sub&&!slug.test(sub)||product&&!uuid.test(product))return json({error:'Invalid discovery event.'},400);
 try{
  const queryStartedAt=performance.now();
  const categoryResult=await getPool().query("SELECT id FROM public.marketplace_categories WHERE slug=$1 AND is_active IS TRUE AND publication_status='published' AND audience_policy='general'",[category]);
  if(!categoryResult.rowCount)return json({accepted:false},202);
  if(sub){const subResult=await getPool().query("SELECT id FROM public.marketplace_subcategories WHERE marketplace_category_id=$1 AND slug=$2 AND is_active IS TRUE AND publication_status='published'",[categoryResult.rows[0].id,sub]);if(!subResult.rowCount)return json({accepted:false},202);}
  if(product){const p=await getPool().query("SELECT id FROM public.marketplace_products WHERE id=$1 AND is_active IS TRUE AND marketplace_visible IS TRUE",[product]);if(!p.rowCount)return json({accepted:false},202);}
  const tileKey=sub?category+'-'+sub:category;
  const recorded=await getPool().query('INSERT INTO public.marketplace_discovery_events(event_type,tile_key,category_slug,subcategory_slug,product_id,session_key,event_day) VALUES($1,$2,$3,$4,$5,$6,CURRENT_DATE) ON CONFLICT DO NOTHING RETURNING id',[type,tileKey,category,sub,product,visitorKey]);
  if(recorded.rowCount) await getPool().query(`INSERT INTO public.marketplace_discovery_metrics_daily(metric_date,tile_key,category_slug,subcategory_slug,product_id,impressions,clicks,saves) VALUES(CURRENT_DATE,$1,$2,$3,$4,$5,$6,$7) ON CONFLICT(metric_date,tile_key) DO UPDATE SET impressions=marketplace_discovery_metrics_daily.impressions+EXCLUDED.impressions,clicks=marketplace_discovery_metrics_daily.clicks+EXCLUDED.clicks,saves=marketplace_discovery_metrics_daily.saves+EXCLUDED.saves`,[tileKey,category,sub,product,type==='impression'?1:0,type==='click'?1:0,type==='save'?1:0]);
  return json({accepted:true},202,`db;dur=${Math.round(performance.now()-queryStartedAt)}, handler;dur=${Math.round(performance.now()-handlerStartedAt)}`);
 }catch(e){console.error('[discovery-event] write',e?.code||e?.message);return json({error:'Event could not be recorded.'},500);}
};
