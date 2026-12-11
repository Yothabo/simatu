import { Pool } from 'pg';
import { canViewMarketplaceTestFixtures } from './_shared/marketplace-test-fixtures.mjs';

import { requireAdmin } from './_shared/auth.mjs';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';
const pool=new Pool({connectionString:runtimeDatabaseUrl(),ssl:marketplaceDbSsl(),max:2,idleTimeoutMillis:10000,connectionTimeoutMillis:10000});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=(message,status=400)=>json({error:message},status);
async function auth(req){const a=await requireAdmin(req,pool);if(!a)return{response:fail('Authentication required.',401)};if(a.role!=='super_admin')return{response:fail('Super Admin access required.',403)};return{admin:a};}
async function list(includeTestFixtures){
 const [items,movements,totals]=await Promise.all([
 pool.query(`SELECT p.id product_id,p.name product_name,COALESCE(v.sku,p.sku) sku,v.id variant_id,v.name variant_name,COALESCE(v.price,p.price) price,COALESCE(v.supplier_cost,p.supplier_cost) supplier_cost,(p.is_active AND (v.id IS NULL OR v.is_active)) is_active,COALESCE(b.on_hand_quantity,0)::int on_hand_quantity,COALESCE(b.reserved_quantity,0)::int reserved_quantity,(COALESCE(b.on_hand_quantity,0)-COALESCE(b.reserved_quantity,0))::int available_quantity,COALESCE(b.is_initialized,FALSE) is_initialized,b.updated_at FROM public.marketplace_products p LEFT JOIN public.marketplace_product_variants v ON v.marketplace_product_id=p.id AND v.is_active IS TRUE LEFT JOIN public.marketplace_inventory_balances b ON b.marketplace_product_id=p.id AND b.marketplace_variant_id IS NOT DISTINCT FROM v.id WHERE p.is_active IS TRUE AND ($1::boolean IS TRUE OR (p.is_test_data IS NOT TRUE AND p.test_batch_id IS NULL)) ORDER BY p.name,v.sort_order NULLS FIRST,v.name`,[includeTestFixtures]),
 pool.query(`SELECT m.id,m.marketplace_product_id product_id,m.marketplace_variant_id variant_id,p.name product_name,COALESCE(v.sku,p.sku) product_sku,v.name variant_name,m.movement_type,m.quantity_delta,m.reserved_delta,m.source_type,m.reason,m.actor_email,m.created_at FROM public.marketplace_inventory_movements m JOIN public.marketplace_products p ON p.id=m.marketplace_product_id LEFT JOIN public.marketplace_product_variants v ON v.id=m.marketplace_variant_id WHERE ($1::boolean IS TRUE OR (p.is_test_data IS NOT TRUE AND p.test_batch_id IS NULL)) ORDER BY m.created_at DESC LIMIT 100`,[includeTestFixtures]),
 pool.query(`SELECT COALESCE(SUM(m.quantity_delta) FILTER(WHERE m.movement_type IN('opening_stock','replenishment')),0)::int received,COALESCE(SUM(ABS(m.quantity_delta)) FILTER(WHERE m.movement_type IN('adjustment_increase','adjustment_decrease')),0)::int adjusted FROM public.marketplace_inventory_movements m JOIN public.marketplace_products p ON p.id=m.marketplace_product_id WHERE ($1::boolean IS TRUE OR (p.is_test_data IS NOT TRUE AND p.test_batch_id IS NULL))`,[includeTestFixtures])
 ]);
 return json({inventory:items.rows,movements:movements.rows,aggregates:totals.rows[0]});
}
async function record(body,admin){
 const includeTestFixtures=canViewMarketplaceTestFixtures();
 const productId=String(body?.product_id||''),variantId=body?.variant_id==null||body.variant_id===''?null:String(body.variant_id),action=String(body?.action||''),qty=Number(body?.quantity),reason=typeof body?.reason==='string'?body.reason.trim():'';
 if(!uuid.test(productId)||(variantId&&!uuid.test(variantId)))return fail('A valid product and variant ID are required.');
 if(!['opening-stock','replenishment','adjustment-increase','adjustment-decrease'].includes(action))return fail('Unsupported stock action.');
 if(!Number.isInteger(qty)||qty<1||qty>1000000)return fail('Quantity must be a positive whole number.');
 if(action!=='opening-stock'&&(reason.length<3||reason.length>500))return fail('A reason between 3 and 500 characters is required.');
 const delta=action==='adjustment-decrease'?-qty:qty,type=action==='opening-stock'?'opening_stock':action.replaceAll('-','_'),c=await pool.connect();
 try{
 await c.query('BEGIN');
 const p=await c.query('SELECT id FROM public.marketplace_products WHERE id=$1 AND is_active IS TRUE AND ($2::boolean IS TRUE OR (is_test_data IS NOT TRUE AND test_batch_id IS NULL)) FOR UPDATE',[productId,includeTestFixtures]);
 if(!p.rowCount){await c.query('ROLLBACK');return fail('Active product not found.',404);}
 if(variantId){const v=await c.query('SELECT id FROM public.marketplace_product_variants WHERE id=$1 AND marketplace_product_id=$2 AND is_active IS TRUE FOR UPDATE',[variantId,productId]);if(!v.rowCount){await c.query('ROLLBACK');return fail('Active variant not found for this product.',404);}}
 else{const v=await c.query('SELECT 1 FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 AND is_active IS TRUE LIMIT 1',[productId]);if(v.rowCount){await c.query('ROLLBACK');return fail('Stock must be recorded against a variant for this product.',409);}}
 await c.query('INSERT INTO public.marketplace_inventory_balances(marketplace_product_id,marketplace_variant_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[productId,variantId]);
 const b=await c.query('SELECT id,on_hand_quantity,reserved_quantity,is_initialized FROM public.marketplace_inventory_balances WHERE marketplace_product_id=$1 AND marketplace_variant_id IS NOT DISTINCT FROM $2::uuid FOR UPDATE',[productId,variantId]),cur=b.rows[0];
 if(action==='opening-stock'&&cur.is_initialized){await c.query('ROLLBACK');return fail('Opening stock has already been recorded.',409);}
 if(action!=='opening-stock'&&!cur.is_initialized){await c.query('ROLLBACK');return fail('Record opening stock before other stock movements.',409);}
 const next=cur.on_hand_quantity+delta;
 if(next<cur.reserved_quantity||next>2147483647){await c.query('ROLLBACK');return fail('Stock adjustment would violate the available stock limits.',409);}
 await c.query('UPDATE public.marketplace_inventory_balances SET on_hand_quantity=$1,is_initialized=TRUE,updated_at=NOW() WHERE id=$2',[next,cur.id]);
 const m=await c.query(`INSERT INTO public.marketplace_inventory_movements(marketplace_product_id,marketplace_variant_id,movement_type,quantity_delta,reserved_delta,source_type,reason,actor_id,actor_email) VALUES($1,$2,$3,$4,0,'admin',$5,$6,$7) RETURNING id,movement_type,quantity_delta,reason,created_at`,[productId,variantId,type,delta,reason||'Opening stock',admin.id,admin.email||null]);
 await c.query('COMMIT');return json({success:true,movement:m.rows[0]});
 }catch(e){await c.query('ROLLBACK').catch(()=>{});console.error('[marketplace-inventory] movement failed',{code:e?.code||null});return fail(e?.code==='23505'?'A stock balance already exists for this product or variant.':'Unable to record stock movement.',e?.code==='23505'?409:500);}finally{c.release();}
}
export default async req=>{try{if(!process.env.SUPABASE_DB_RUNTIME_URL)return fail('Marketplace inventory service is not configured.',500);if(!['GET','POST'].includes(req.method))return fail('Method not allowed.',405);const a=await auth(req);if(a.response)return a.response;if(req.method==='GET')return await list(canViewMarketplaceTestFixtures());let body;try{body=await req.json();}catch{return fail('Malformed JSON.');}return await record(body,a.admin);}catch(e){console.error('[marketplace-inventory] handler failed',{code:e?.code||null});return fail('Marketplace inventory service unavailable.',500);}};
