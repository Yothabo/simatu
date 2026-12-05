import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';
import { requireAdmin } from './_shared/auth.mjs';

const pool = new Pool({ connectionString: runtimeDatabaseUrl(), ssl: marketplaceDbSsl(), max: 2, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const keys = ['recommended','popular','new_arrivals','explore'];
const defaultZones = [
  {key:'recommended',label:'Recommended',row:0,column:0,rows:4,columns:4,enabled:true},
  {key:'popular',label:'Popular',row:0,column:4,rows:4,columns:4,enabled:true},
  {key:'new_arrivals',label:'New Arrivals',row:4,column:0,rows:4,columns:4,enabled:true},
  {key:'explore',label:'Explore',row:4,column:4,rows:4,columns:4,enabled:true},
];
const defaultWeights = {purchase:.28,conversion:.2,engagement:.12,recency:.12,underexposure:.16,diversity:.12};
const validZones = (zones) => {
  if (!Array.isArray(zones) || zones.length !== 4 || zones.some(z => !z || !keys.includes(z.key) || !Number.isInteger(z.row) || !Number.isInteger(z.column) || !Number.isInteger(z.rows) || !Number.isInteger(z.columns) || z.rows < 1 || z.columns < 1 || z.row < 0 || z.column < 0 || z.row + z.rows > 8 || z.column + z.columns > 8 || typeof z.enabled !== 'boolean')) return false;
  const cells = new Set();
  for (const z of zones) for (let r=z.row;r<z.row+z.rows;r++) for (let c=z.column;c<z.column+z.columns;c++) { const cell=r+':'+c; if(cells.has(cell))return false;cells.add(cell); }
  return zones.every(z=>keys.includes(z.key)) && new Set(zones.map(z=>z.key)).size===4;
};
export function isValidDiscoveryWeights(w) {
  const weightKeys = Object.keys(defaultWeights);
  if (!w || typeof w !== 'object' || Array.isArray(w) || Object.keys(w).length !== weightKeys.length) {
    return false;
  }
  const values = weightKeys.map((key) => Number(w[key]));
  return values.every((value) => Number.isFinite(value) && value >= 0 && value <= 1) &&
    Math.abs(values.reduce((sum, value) => sum + value, 0) - 1) < 0.001;
}
export default async request => {
  let admin;
  try { admin=await requireAdmin(request,pool); } catch(e) { console.error('[discovery-intelligence] auth error',e?.message||'unknown'); return json({error:'Unable to verify administrator access.'},503); }
  if(!admin)return json({error:'Authentication required.'},401);
  if(admin.role!=='super_admin')return json({error:'Platform administrator access required.'},403);
  if(request.method==='GET') {
    try { const r=await pool.query('SELECT zones,weights,refresh_minutes,new_arrivals_days,minimum_impressions,max_per_category,max_per_store,is_enabled,updated_at FROM public.marketplace_discovery_engine_settings WHERE id=TRUE');
      const row=r.rows[0]||{};return json({settings:{zones:row.zones||defaultZones,weights:row.weights||defaultWeights,refreshMinutes:row.refresh_minutes||60,newArrivalsDays:row.new_arrivals_days||30,minimumImpressions:row.minimum_impressions??10,maxPerCategory:row.max_per_category||4,maxPerStore:row.max_per_store||4,enabled:row.is_enabled??true,updatedAt:row.updated_at}});
    } catch(e) {console.error('[discovery-intelligence] read',e?.code||e?.message);return json({error:'Discovery settings could not be loaded.'},500);}
  }
  if(request.method!=='PUT')return json({error:'Method not allowed.'},405);
  let body;try{body=await request.json();}catch{return json({error:'Invalid JSON.'},400);}
  const s=body?.settings||body;
  if(!validZones(s.zones))return json({error:'Invalid discovery zones. Zones must be unique, non-overlapping and fit the 8×8 board.'},400);
  if(!isValidDiscoveryWeights(s.weights))return json({error:'Weights must be numeric, between 0 and 1, and sum to 1.'},400);
  const refreshMinutes=Number(s.refreshMinutes),newArrivalsDays=Number(s.newArrivalsDays),minimumImpressions=Number(s.minimumImpressions),maxPerCategory=Number(s.maxPerCategory),maxPerStore=Number(s.maxPerStore);
  if(!Number.isInteger(refreshMinutes)||refreshMinutes<15||refreshMinutes>1440||!Number.isInteger(newArrivalsDays)||newArrivalsDays<1||newArrivalsDays>180||!Number.isInteger(minimumImpressions)||minimumImpressions<0||minimumImpressions>100000||!Number.isInteger(maxPerCategory)||maxPerCategory<1||maxPerCategory>16||!Number.isInteger(maxPerStore)||maxPerStore<1||maxPerStore>16||typeof s.enabled!=='boolean')return json({error:'Invalid engine settings. Refresh: 15–1440 minutes, new-arrival window: 1–180 days, exposure: 0–100000, category/store limits: 1–16.'},400);
  try {
    const result=await pool.query(`INSERT INTO public.marketplace_discovery_engine_settings(id,zones,weights,refresh_minutes,new_arrivals_days,minimum_impressions,max_per_category,max_per_store,is_enabled,updated_at,updated_by) VALUES(TRUE,$1::jsonb,$2::jsonb,$3,$4,$5,$6,$7,$8,NOW(),$9) ON CONFLICT(id) DO UPDATE SET zones=EXCLUDED.zones,weights=EXCLUDED.weights,refresh_minutes=EXCLUDED.refresh_minutes,new_arrivals_days=EXCLUDED.new_arrivals_days,minimum_impressions=EXCLUDED.minimum_impressions,max_per_category=EXCLUDED.max_per_category,max_per_store=EXCLUDED.max_per_store,is_enabled=EXCLUDED.is_enabled,updated_at=NOW(),updated_by=EXCLUDED.updated_by RETURNING updated_at`,[JSON.stringify(s.zones),JSON.stringify(s.weights),refreshMinutes,newArrivalsDays,minimumImpressions,maxPerCategory,maxPerStore,s.enabled,admin.user?.id||admin.id||null]);
    return json({saved:true,updatedAt:result.rows[0].updated_at});
  } catch(e) {console.error('[discovery-intelligence] save',e?.code||e?.message);return json({error:'Discovery settings could not be saved.'},500);}
};
