import { Pool } from 'pg';
import { requireAdmin } from './_shared/auth.mjs';
import { pharmaceuticalEligibilitySql } from './_shared/pharmaceutical-eligibility.mjs';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({ connectionString: runtimeDatabaseUrl(), ssl: marketplaceDbSsl(), max: 2, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const testModeEnabled = process.env.MARKETPLACE_TEST_MODE === 'true' && process.env.CONTEXT !== 'production';
const testBatchId = process.env.MARKETPLACE_TEST_BATCH_ID || 'simatu-app-test-2026-12';
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers });
const imageUrlValid = (value) => { try { return ['https:', 'http:'].includes(new URL(value).protocol); } catch { return false; } };

export function isValidSystemAttributeValue(definition, value) {
  const validation = definition.validation && typeof definition.validation === 'object'
    ? definition.validation
    : {};
  if (validation.verifiedOnly === true) return false;
  switch (definition.data_type) {
    case 'text':
      return typeof value === 'string'
        && (typeof validation.maxLength !== 'number' || value.length <= validation.maxLength);
    case 'boolean':
      return typeof value === 'boolean';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
        && (typeof validation.minimum !== 'number' || value >= validation.minimum)
        && (typeof validation.maximum !== 'number' || value <= validation.maximum);
    case 'select': {
      const allowed = Array.isArray(validation.options)
        ? validation.options
        : Array.isArray(validation.values) ? validation.values : null;
      return typeof value === 'string' && Boolean(allowed?.includes(value));
    }
    case 'multi_select':
      return Array.isArray(value)
        && value.every((entry) => typeof entry === 'string')
        && (!Array.isArray(validation.values) || value.every((entry) => validation.values.includes(entry)));
    case 'measurement':
      return typeof value === 'string'
        && (typeof validation.maxLength !== 'number' || value.length <= validation.maxLength);
    case 'date':
      return typeof value === 'string' && !Number.isNaN(Date.parse(value));
    default:
      return false;
  }
}

function validate(body) {
  const p = {
    name: typeof body?.name === 'string' ? body.name.trim() : '',
    sku: typeof body?.sku === 'string' ? body.sku.trim().toUpperCase() : '',
    description: typeof body?.description === 'string' ? body.description.trim() : '',
    image_url: typeof body?.image_url === 'string' ? body.image_url.trim() : '',
    price: Number(body?.price),
    supplier_cost: body?.supplier_cost == null ? null : Number(body.supplier_cost),
    category_slug: typeof body?.category_slug === 'string' ? body.category_slug.trim() : '',
    subcategory_id: typeof body?.subcategory_id === 'string' ? body.subcategory_id.trim() : '',
    variants: body?.variants ?? [],
    attributes: body?.attributes ?? [],
    is_active: body?.is_active !== false,
    marketplace_visible: body?.marketplace_visible !== false,
    is_featured: body?.is_featured === true,
    is_recommended: body?.is_recommended === true,
    sort_order: Number.isInteger(body?.sort_order) && body.sort_order >= 0 ? body.sort_order : 0,
  };
  if (!p.name || p.name.length > 200) return 'Product name is required (max 200 characters).';
  if (!p.sku || p.sku.length > 100 || !/^[A-Z0-9][A-Z0-9._/-]*$/.test(p.sku)) return 'A valid unique SKU is required.';
  if (!Number.isFinite(p.price) || p.price < 0 || p.price > 1000000) return 'A valid price is required.';
  if (p.supplier_cost !== null && (!Number.isFinite(p.supplier_cost) || p.supplier_cost < 0 || p.supplier_cost > 1000000)) return 'Supplier cost is invalid.';
  if (!p.image_url || p.image_url.length > 2048 || !imageUrlValid(p.image_url)) return 'A valid HTTP(S) product image URL is required.';
  if (!p.category_slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.category_slug)) return 'A marketplace category is required.';
  if (!uuidPattern.test(p.subcategory_id)) return 'A valid marketplace subcategory is required.';
  if (p.description.length > 10000) return 'Description is too long.';
  if (!Array.isArray(p.variants) || p.variants.length > 100) return 'Variants must be a list of up to 100 entries.';
  if (!Array.isArray(p.attributes) || p.attributes.length > 100) return 'Attributes must be a list of up to 100 entries.';
  for (const v of p.variants) if (!v || typeof v.sku !== 'string' || !v.sku.trim() || !Number.isFinite(Number(v.price)) || Number(v.price) < 0 || !v.options || typeof v.options !== 'object' || Array.isArray(v.options)) return 'Each variant requires SKU, price, and an options object.';
  const variantSkus = p.variants.map((v) => typeof v?.sku === 'string' ? v.sku.trim().toUpperCase() : '');
  if (new Set(variantSkus).size !== variantSkus.length) return 'Variant SKUs must be unique within a product.';
  for (const a of p.attributes) if (!a || typeof a.key !== 'string' || !/^[a-z][a-z0-9_]{0,79}$/.test(a.key) || typeof a.label !== 'string' || !a.label.trim() || !['text','number','boolean','date','measurement','select','multi_select'].includes(a.data_type) || !Object.hasOwn(a,'value')) return 'Invalid product attribute.';
  return p;
}

async function superAdmin(request) {
  const admin = await requireAdmin(request, pool);
  if (!admin) return { response: json({ error: 'Authentication required.' }, 401) };
  if (admin.role !== 'super_admin') return { response: json({ error: 'Super Admin access required.' }, 403) };
  return { admin };
}

async function list(request) {
  const url = new URL(request.url);
  const adminScope = url.searchParams.get('scope') === 'admin';
  if (adminScope) { const auth = await superAdmin(request); if (auth.response) return auth.response; }
  const filters = adminScope ? ['TRUE'] : ['mp.is_active IS TRUE'];
  const vals = [];
  if (!adminScope) {
    vals.push(testModeEnabled, testBatchId);
    filters.push("(mp.is_test_data IS NOT TRUE OR ($" + (vals.length-1) + "::boolean IS TRUE AND mp.is_test_data IS TRUE AND mp.test_batch_id = $" + vals.length + ")) AND mp.marketplace_visible IS TRUE AND mc.is_active IS TRUE AND mc.publication_status = 'published' AND mc.audience_policy = 'general' AND msc.is_active IS TRUE AND msc.publication_status = 'published'");
    filters.push(`(mc.slug <> 'pharmaceuticals' OR ${pharmaceuticalEligibilitySql('mp')})`);
  }
  const cat = url.searchParams.get('category');
  const sub = url.searchParams.get('subcategory_id');
  if (cat) { vals.push(cat); filters.push('mc.slug = $' + vals.length); }
  if (sub && uuidPattern.test(sub)) { vals.push(sub); filters.push('mp.marketplace_subcategory_id = $' + vals.length); }
  const productColumns = adminScope
    ? 'mp.*'
    : `mp.id, mp.name, mp.sku, mp.description, mp.price, mp.image_url,
       mp.marketplace_category_id, mp.marketplace_subcategory_id,
       mp.is_active, mp.marketplace_visible, mp.sort_order,
       mp.is_featured, mp.is_recommended, mp.created_at, mp.updated_at`;
  const variantColumns = adminScope
    ? '*'
    : 'id, marketplace_product_id, sku, name, price, options, is_active, sort_order, created_at, updated_at';

  const result = await pool.query(`
    WITH sales AS (
      SELECT oi.marketplace_product_id,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled'),0)::int AS sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '7 days'),0)::int AS recent_sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '14 days' AND o.created_at < NOW()-INTERVAL '7 days'),0)::int AS previous_sales_count
      FROM public.marketplace_order_items oi
      JOIN public.marketplace_orders o ON o.id=oi.order_id
      WHERE o.is_test_data IS NOT TRUE
      GROUP BY oi.marketplace_product_id
    ),
    engagement AS (
      SELECT product_id,
        COUNT(*) FILTER (WHERE event_type IN ('click','save') AND created_at >= NOW()-INTERVAL '7 days')::int AS recent_engagement_count,
        COUNT(*) FILTER (WHERE event_type IN ('click','save') AND created_at >= NOW()-INTERVAL '14 days' AND created_at < NOW()-INTERVAL '7 days')::int AS previous_engagement_count
      FROM public.marketplace_discovery_events
      WHERE product_id IS NOT NULL AND created_at >= NOW()-INTERVAL '14 days'
      GROUP BY product_id
    )
    SELECT ${productColumns}, mc.slug AS category_slug, mc.name AS category_name,
      msc.slug AS subcategory_slug, msc.name AS subcategory_name,
      COALESCE(s.sales_count,0)::int AS sales_count,
      COALESCE(s.recent_sales_count,0)::int AS recent_sales_count,
      COALESCE(s.previous_sales_count,0)::int AS previous_sales_count,
      COALESCE(e.recent_engagement_count,0)::int AS recent_engagement_count,
      COALESCE(e.previous_engagement_count,0)::int AS previous_engagement_count,
      (COALESCE(s.recent_sales_count,0)*3 + COALESCE(e.recent_engagement_count,0)*2)::int AS trend_score,
      (COALESCE(s.previous_sales_count,0)*3 + COALESCE(e.previous_engagement_count,0)*2)::int AS previous_trend_score,
      COALESCE((SELECT new_arrivals_days FROM public.marketplace_discovery_engine_settings WHERE id=TRUE),30)::int AS new_arrivals_window_days
    FROM public.marketplace_products mp
    JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
    JOIN public.marketplace_subcategories msc ON msc.id=mp.marketplace_subcategory_id AND msc.marketplace_category_id=mc.id
    LEFT JOIN sales s ON s.marketplace_product_id=mp.id
    LEFT JOIN engagement e ON e.product_id=mp.id
    WHERE ` + filters.join(' AND ') + ' ORDER BY mc.sort_order,msc.sort_order,mp.sort_order,mp.created_at DESC', vals);
  const ids = result.rows.map(x => x.id);
  if (!ids.length) return json({ products: [] }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
  const [vr, ar] = await Promise.all([
    pool.query('SELECT ' + variantColumns + ' FROM public.marketplace_product_variants WHERE marketplace_product_id=ANY($1::uuid[])' + (adminScope ? '' : ' AND is_active IS TRUE') + ' ORDER BY sort_order', [ids]),
    pool.query("SELECT v.marketplace_product_id,d.attribute_key,d.label,d.data_type,d.unit,d.validation,d.is_required,d.sort_order,d.is_active,v.value FROM public.marketplace_product_attribute_values v JOIN public.product_attribute_definitions d ON d.id=v.definition_id AND d.scope IN ('marketplace','system')" + (adminScope ? '' : ' AND d.is_active IS TRUE') + " WHERE v.marketplace_product_id=ANY($1::uuid[])", [ids])
  ]);
  const vm = new Map(), am = new Map();
  for (const v of vr.rows) { const a=vm.get(v.marketplace_product_id)||[]; a.push(v); vm.set(v.marketplace_product_id,a); }
  for (const a of ar.rows) { const b=am.get(a.marketplace_product_id)||[]; b.push(a); am.set(a.marketplace_product_id,b); }
  return json({ products: result.rows.map(p => ({ ...p, variants: vm.get(p.id)||[], attributes: am.get(p.id)||[] })) }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
}

async function save(body, update) {
  const p = validate(body);
  if (typeof p === 'string') return json({ error: p }, 400);
  if (update && !uuidPattern.test(String(body.id || ''))) return json({ error: 'Valid product ID required.' }, 400);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const taxonomy = await client.query("SELECT mc.id category_id,ms.id subcategory_id,ms.slug subcategory_slug FROM public.marketplace_categories mc JOIN public.marketplace_subcategories ms ON ms.marketplace_category_id=mc.id WHERE mc.slug=$1 AND mc.is_active IS TRUE AND mc.publication_status='published' AND mc.audience_policy='general' AND ms.id=$2 AND ms.is_active IS TRUE AND ms.publication_status='published'", [p.category_slug,p.subcategory_id]);
    if (!taxonomy.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Category or subcategory unavailable.' }, 400); }
    const t=taxonomy.rows[0];
    const params=[p.name,p.sku,p.description,p.price,p.supplier_cost,p.image_url,t.category_id,t.subcategory_id,p.is_active,p.marketplace_visible,p.sort_order];
    let saved;
    if (update) {
      saved=await client.query('UPDATE public.marketplace_products SET name=$1,sku=$2,description=$3,price=$4,supplier_cost=$5,image_url=$6,marketplace_category_id=$7,marketplace_subcategory_id=$8,is_active=$9,marketplace_visible=$10,sort_order=$11,is_featured=$12,is_recommended=$13,updated_at=now() WHERE id=$14 RETURNING *',params.concat([p.is_featured,p.is_recommended,body.id]));
      if (!saved.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Product not found.' }, 404); }
    } else saved=await client.query("INSERT INTO public.marketplace_products(name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,is_featured,is_recommended,product_source) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'platform') RETURNING *",params.concat([p.is_featured,p.is_recommended]));
    const productId=saved.rows[0].id;
    // An omitted variants field means the caller is editing product-level
    // details only. Preserve existing variant IDs and inventory references.
    if (Array.isArray(body.variants)) {
      // Preserve variant identities because order lines and inventory records may
      // reference them. Omitted variants are retired, never physically deleted.
      await client.query(
        'UPDATE public.marketplace_product_variants SET is_active=FALSE, updated_at=now() WHERE marketplace_product_id=$1',
        [productId],
      );
      for (const [i,v] of p.variants.entries()) {
        const variant = await client.query(
          `INSERT INTO public.marketplace_product_variants AS existing
             (marketplace_product_id,sku,name,price,supplier_cost,options,sort_order,is_active)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (sku) DO UPDATE SET
             name=EXCLUDED.name,
             price=EXCLUDED.price,
             supplier_cost=EXCLUDED.supplier_cost,
             options=EXCLUDED.options,
             sort_order=EXCLUDED.sort_order,
             is_active=EXCLUDED.is_active,
             updated_at=now()
           WHERE existing.marketplace_product_id=EXCLUDED.marketplace_product_id
           RETURNING id`,
          [productId,v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false],
        );
        if (!variant.rowCount) {
          throw Object.assign(new Error('Variant SKU is already assigned to another product.'), { code: '23505' });
        }
      }
    }
    for (const [i,a] of p.attributes.entries()) {
      const systemDefinition = await client.query(
        "SELECT id,data_type,validation FROM public.product_attribute_definitions WHERE attribute_key=$1 AND scope='system' AND is_active IS TRUE",
        [a.key],
      );
      let definitionId;
      if (systemDefinition.rowCount) {
        if (systemDefinition.rows[0].data_type !== a.data_type
          || !isValidSystemAttributeValue(systemDefinition.rows[0], a.value)) {
          await client.query('ROLLBACK');
          return json({ error: `Attribute value is invalid for ${a.key}.` }, 400);
        }
        await client.query(
          `DELETE FROM public.marketplace_product_attribute_values pav
           USING public.product_attribute_definitions pad
           WHERE pav.definition_id=pad.id
             AND pav.marketplace_product_id=$1
             AND pad.scope='marketplace'
             AND pad.attribute_key=$2`,
          [productId,a.key],
        );
        definitionId = systemDefinition.rows[0].id;
      } else {
        const createdDefinition = await client.query(
          "INSERT INTO public.product_attribute_definitions(attribute_key,label,data_type,scope,marketplace_product_id,unit,validation,is_required,sort_order,is_active) VALUES($1,$2,$3,'marketplace',$4,$5,$6,$7,$8,$9) ON CONFLICT (marketplace_product_id,attribute_key) WHERE scope='marketplace' DO UPDATE SET label=EXCLUDED.label,data_type=EXCLUDED.data_type,unit=EXCLUDED.unit,validation=EXCLUDED.validation,is_required=EXCLUDED.is_required,sort_order=EXCLUDED.sort_order,is_active=EXCLUDED.is_active RETURNING id",
          [a.key,a.label.trim(),a.data_type,productId,a.unit||null,JSON.stringify(a.validation||{}),Boolean(a.required),Number.isInteger(a.sort_order)?a.sort_order:i,a.is_active!==false],
        );
        definitionId = createdDefinition.rows[0].id;
      }
      await client.query(
        'INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) VALUES($1,$2,$3) ON CONFLICT(marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',
        [productId,definitionId,JSON.stringify(a.value)],
      );
    }
    if (p.category_slug === 'pharmaceuticals') {
      const missingRequired = await client.query(
        `SELECT d.attribute_key
         FROM public.marketplace_attribute_rules r
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_product_attribute_values v
           ON v.definition_id=d.id AND v.marketplace_product_id=$1
         WHERE r.marketplace_category_id=$2
           AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
           AND r.is_active IS TRUE AND r.is_required IS TRUE
           AND (v.id IS NULL OR v.value IS NULL OR v.value='null'::jsonb OR v.value='""'::jsonb OR (jsonb_typeof(v.value)='string' AND btrim(v.value #>> '{}')=''))
         ORDER BY r.sort_order
        `,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: `Required pharmaceutical attributes are missing: ${missingRequired.rows.map((row) => row.attribute_key).join(', ')}.` }, 400);
      }
    }
    const eligibility = await client.query(
      `SELECT mc.slug AS category_slug, ${pharmaceuticalEligibilitySql('mp')} AS pharmaceutical_eligible
       FROM public.marketplace_products mp
       JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
       WHERE mp.id=$1`,
      [productId],
    );
    if (eligibility.rows[0]?.category_slug === 'pharmaceuticals'
      && p.marketplace_visible
      && eligibility.rows[0]?.pharmaceutical_eligible !== true) {
      await client.query('ROLLBACK');
      return json({ error: 'Pharmaceutical products require verified sale eligibility, non-prescription status, an allowed schedule and an approved classification before publication.' }, 400);
    }

    const hydrated = await client.query(
      `SELECT mp.*, mc.slug AS category_slug, mc.name AS category_name,
              msc.slug AS subcategory_slug, msc.name AS subcategory_name
       FROM public.marketplace_products mp
       JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
       JOIN public.marketplace_subcategories msc ON msc.id=mp.marketplace_subcategory_id
       WHERE mp.id=$1`,
      [productId],
    );
    const [variantRows, attributeRows] = await Promise.all([
      client.query(
        'SELECT id, marketplace_product_id, sku, name, price, options, is_active, sort_order FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 ORDER BY sort_order',
        [productId],
      ),
      client.query(
        `SELECT d.attribute_key, d.label, d.data_type, d.unit, d.validation,
                d.is_required, d.sort_order, d.is_active, v.value
         FROM public.marketplace_product_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         WHERE v.marketplace_product_id=$1 AND d.scope IN ('marketplace','system')`,
        [productId],
      ),
    ]);
    await client.query('COMMIT');
    return json({
      product: {
        ...hydrated.rows[0],
        variants: variantRows.rows,
        attributes: attributeRows.rows,
      },
    }, update ? 200 : 201);
  } catch(e) { await client.query('ROLLBACK').catch(()=>{}); if(e?.code==='23505') return json({ error:'Product or variant SKU is already in use.' },409); throw e; } finally { client.release(); }
}

async function remove(body) {
  if (!uuidPattern.test(String(body?.id||''))) return json({ error:'Valid product ID required.' },400);
  // Products can be referenced by historical order lines, analytics and inventory.
  // Archive from the active catalogue instead of deleting the underlying record.
  const result=await pool.query(
    'UPDATE public.marketplace_products SET is_active=FALSE, marketplace_visible=FALSE, updated_at=now() WHERE id=$1 RETURNING id,name,sku,is_active,marketplace_visible',
    [body.id],
  );
  return result.rowCount?json({archived:result.rows[0]}):json({error:'Product not found.'},404);
}

export default async (request) => {
  try {
    if (request.method==='GET') return await list(request);
    if (!['POST','PATCH','DELETE'].includes(request.method)) return json({error:'Method not allowed.'},405,{Allow:'GET, POST, PATCH, DELETE'});
    const auth=await superAdmin(request); if(auth.response) return auth.response;
    let body; try { body=await request.json(); } catch { return json({error:'Malformed JSON.'},400); }
    if(request.method==='DELETE') return await remove(body);
    if (request.method === 'PATCH' && body?.action === 'set-status') {
      if (!uuidPattern.test(String(body.id || '')) || typeof body.is_active !== 'boolean') {
        return json({ error: 'Valid product ID and status are required.' }, 400);
      }
      const updated = await pool.query(
        'UPDATE public.marketplace_products SET is_active=$1, updated_at=now() WHERE id=$2 RETURNING id,name,is_active',
        [body.is_active, body.id],
      );
      return updated.rowCount
        ? json({ product: updated.rows[0] })
        : json({ error: 'Product not found.' }, 404);
    }
    return await save(body,request.method==='PATCH');
  } catch(e) {
    console.error('[marketplace-products]',{code:e?.code||null,message:e?.message||'Unknown error'});
    return json({error:'Marketplace products are temporarily unavailable.'},500,{'Cache-Control':'no-store'});
  }
};
 + (vals.length-1) + '::boolean IS TRUE AND mp.is_test_data IS TRUE AND mp.test_batch_id = 
    filters.push(`(mc.slug <> 'pharmaceuticals' OR ${pharmaceuticalEligibilitySql('mp')})`);
  }
  const cat = url.searchParams.get('category');
  const sub = url.searchParams.get('subcategory_id');
  if (cat) { vals.push(cat); filters.push('mc.slug = $' + vals.length); }
  if (sub && uuidPattern.test(sub)) { vals.push(sub); filters.push('mp.marketplace_subcategory_id = $' + vals.length); }
  const productColumns = adminScope
    ? 'mp.*'
    : `mp.id, mp.name, mp.sku, mp.description, mp.price, mp.image_url,
       mp.marketplace_category_id, mp.marketplace_subcategory_id,
       mp.is_active, mp.marketplace_visible, mp.sort_order,
       mp.is_featured, mp.is_recommended, mp.created_at, mp.updated_at`;
  const variantColumns = adminScope
    ? '*'
    : 'id, marketplace_product_id, sku, name, price, options, is_active, sort_order, created_at, updated_at';

  const result = await pool.query(`
    WITH sales AS (
      SELECT oi.marketplace_product_id,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled'),0)::int AS sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '7 days'),0)::int AS recent_sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '14 days' AND o.created_at < NOW()-INTERVAL '7 days'),0)::int AS previous_sales_count
      FROM public.marketplace_order_items oi
      JOIN public.marketplace_orders o ON o.id=oi.order_id
      WHERE o.is_test_data IS NOT TRUE
      GROUP BY oi.marketplace_product_id
    ),
    engagement AS (
      SELECT product_id,
        COUNT(*) FILTER (WHERE event_type IN ('click','save') AND created_at >= NOW()-INTERVAL '7 days')::int AS recent_engagement_count,
        COUNT(*) FILTER (WHERE event_type IN ('click','save') AND created_at >= NOW()-INTERVAL '14 days' AND created_at < NOW()-INTERVAL '7 days')::int AS previous_engagement_count
      FROM public.marketplace_discovery_events
      WHERE product_id IS NOT NULL AND created_at >= NOW()-INTERVAL '14 days'
      GROUP BY product_id
    )
    SELECT ${productColumns}, mc.slug AS category_slug, mc.name AS category_name,
      msc.slug AS subcategory_slug, msc.name AS subcategory_name,
      COALESCE(s.sales_count,0)::int AS sales_count,
      COALESCE(s.recent_sales_count,0)::int AS recent_sales_count,
      COALESCE(s.previous_sales_count,0)::int AS previous_sales_count,
      COALESCE(e.recent_engagement_count,0)::int AS recent_engagement_count,
      COALESCE(e.previous_engagement_count,0)::int AS previous_engagement_count,
      (COALESCE(s.recent_sales_count,0)*3 + COALESCE(e.recent_engagement_count,0)*2)::int AS trend_score,
      (COALESCE(s.previous_sales_count,0)*3 + COALESCE(e.previous_engagement_count,0)*2)::int AS previous_trend_score,
      COALESCE((SELECT new_arrivals_days FROM public.marketplace_discovery_engine_settings WHERE id=TRUE),30)::int AS new_arrivals_window_days
    FROM public.marketplace_products mp
    JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
    JOIN public.marketplace_subcategories msc ON msc.id=mp.marketplace_subcategory_id AND msc.marketplace_category_id=mc.id
    LEFT JOIN sales s ON s.marketplace_product_id=mp.id
    LEFT JOIN engagement e ON e.product_id=mp.id
    WHERE ` + filters.join(' AND ') + ' ORDER BY mc.sort_order,msc.sort_order,mp.sort_order,mp.created_at DESC', vals);
  const ids = result.rows.map(x => x.id);
  if (!ids.length) return json({ products: [] }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
  const [vr, ar] = await Promise.all([
    pool.query('SELECT ' + variantColumns + ' FROM public.marketplace_product_variants WHERE marketplace_product_id=ANY($1::uuid[])' + (adminScope ? '' : ' AND is_active IS TRUE') + ' ORDER BY sort_order', [ids]),
    pool.query("SELECT v.marketplace_product_id,d.attribute_key,d.label,d.data_type,d.unit,d.validation,d.is_required,d.sort_order,d.is_active,v.value FROM public.marketplace_product_attribute_values v JOIN public.product_attribute_definitions d ON d.id=v.definition_id AND d.scope IN ('marketplace','system')" + (adminScope ? '' : ' AND d.is_active IS TRUE') + " WHERE v.marketplace_product_id=ANY($1::uuid[])", [ids])
  ]);
  const vm = new Map(), am = new Map();
  for (const v of vr.rows) { const a=vm.get(v.marketplace_product_id)||[]; a.push(v); vm.set(v.marketplace_product_id,a); }
  for (const a of ar.rows) { const b=am.get(a.marketplace_product_id)||[]; b.push(a); am.set(a.marketplace_product_id,b); }
  return json({ products: result.rows.map(p => ({ ...p, variants: vm.get(p.id)||[], attributes: am.get(p.id)||[] })) }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
}

async function save(body, update) {
  const p = validate(body);
  if (typeof p === 'string') return json({ error: p }, 400);
  if (update && !uuidPattern.test(String(body.id || ''))) return json({ error: 'Valid product ID required.' }, 400);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const taxonomy = await client.query("SELECT mc.id category_id,ms.id subcategory_id,ms.slug subcategory_slug FROM public.marketplace_categories mc JOIN public.marketplace_subcategories ms ON ms.marketplace_category_id=mc.id WHERE mc.slug=$1 AND mc.is_active IS TRUE AND mc.publication_status='published' AND mc.audience_policy='general' AND ms.id=$2 AND ms.is_active IS TRUE AND ms.publication_status='published'", [p.category_slug,p.subcategory_id]);
    if (!taxonomy.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Category or subcategory unavailable.' }, 400); }
    const t=taxonomy.rows[0];
    const params=[p.name,p.sku,p.description,p.price,p.supplier_cost,p.image_url,t.category_id,t.subcategory_id,p.is_active,p.marketplace_visible,p.sort_order];
    let saved;
    if (update) {
      saved=await client.query('UPDATE public.marketplace_products SET name=$1,sku=$2,description=$3,price=$4,supplier_cost=$5,image_url=$6,marketplace_category_id=$7,marketplace_subcategory_id=$8,is_active=$9,marketplace_visible=$10,sort_order=$11,is_featured=$12,is_recommended=$13,updated_at=now() WHERE id=$14 RETURNING *',params.concat([p.is_featured,p.is_recommended,body.id]));
      if (!saved.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Product not found.' }, 404); }
    } else saved=await client.query("INSERT INTO public.marketplace_products(name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,is_featured,is_recommended,product_source) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'platform') RETURNING *",params.concat([p.is_featured,p.is_recommended]));
    const productId=saved.rows[0].id;
    // An omitted variants field means the caller is editing product-level
    // details only. Preserve existing variant IDs and inventory references.
    if (Array.isArray(body.variants)) {
      // Preserve variant identities because order lines and inventory records may
      // reference them. Omitted variants are retired, never physically deleted.
      await client.query(
        'UPDATE public.marketplace_product_variants SET is_active=FALSE, updated_at=now() WHERE marketplace_product_id=$1',
        [productId],
      );
      for (const [i,v] of p.variants.entries()) {
        const variant = await client.query(
          `INSERT INTO public.marketplace_product_variants AS existing
             (marketplace_product_id,sku,name,price,supplier_cost,options,sort_order,is_active)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (sku) DO UPDATE SET
             name=EXCLUDED.name,
             price=EXCLUDED.price,
             supplier_cost=EXCLUDED.supplier_cost,
             options=EXCLUDED.options,
             sort_order=EXCLUDED.sort_order,
             is_active=EXCLUDED.is_active,
             updated_at=now()
           WHERE existing.marketplace_product_id=EXCLUDED.marketplace_product_id
           RETURNING id`,
          [productId,v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false],
        );
        if (!variant.rowCount) {
          throw Object.assign(new Error('Variant SKU is already assigned to another product.'), { code: '23505' });
        }
      }
    }
    for (const [i,a] of p.attributes.entries()) {
      const systemDefinition = await client.query(
        "SELECT id,data_type,validation FROM public.product_attribute_definitions WHERE attribute_key=$1 AND scope='system' AND is_active IS TRUE",
        [a.key],
      );
      let definitionId;
      if (systemDefinition.rowCount) {
        if (systemDefinition.rows[0].data_type !== a.data_type
          || !isValidSystemAttributeValue(systemDefinition.rows[0], a.value)) {
          await client.query('ROLLBACK');
          return json({ error: `Attribute value is invalid for ${a.key}.` }, 400);
        }
        await client.query(
          `DELETE FROM public.marketplace_product_attribute_values pav
           USING public.product_attribute_definitions pad
           WHERE pav.definition_id=pad.id
             AND pav.marketplace_product_id=$1
             AND pad.scope='marketplace'
             AND pad.attribute_key=$2`,
          [productId,a.key],
        );
        definitionId = systemDefinition.rows[0].id;
      } else {
        const createdDefinition = await client.query(
          "INSERT INTO public.product_attribute_definitions(attribute_key,label,data_type,scope,marketplace_product_id,unit,validation,is_required,sort_order,is_active) VALUES($1,$2,$3,'marketplace',$4,$5,$6,$7,$8,$9) ON CONFLICT (marketplace_product_id,attribute_key) WHERE scope='marketplace' DO UPDATE SET label=EXCLUDED.label,data_type=EXCLUDED.data_type,unit=EXCLUDED.unit,validation=EXCLUDED.validation,is_required=EXCLUDED.is_required,sort_order=EXCLUDED.sort_order,is_active=EXCLUDED.is_active RETURNING id",
          [a.key,a.label.trim(),a.data_type,productId,a.unit||null,JSON.stringify(a.validation||{}),Boolean(a.required),Number.isInteger(a.sort_order)?a.sort_order:i,a.is_active!==false],
        );
        definitionId = createdDefinition.rows[0].id;
      }
      await client.query(
        'INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) VALUES($1,$2,$3) ON CONFLICT(marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',
        [productId,definitionId,JSON.stringify(a.value)],
      );
    }
    if (p.category_slug === 'pharmaceuticals') {
      const missingRequired = await client.query(
        `SELECT d.attribute_key
         FROM public.marketplace_attribute_rules r
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_product_attribute_values v
           ON v.definition_id=d.id AND v.marketplace_product_id=$1
         WHERE r.marketplace_category_id=$2
           AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
           AND r.is_active IS TRUE AND r.is_required IS TRUE
           AND (v.id IS NULL OR v.value IS NULL OR v.value='null'::jsonb OR v.value='""'::jsonb OR (jsonb_typeof(v.value)='string' AND btrim(v.value #>> '{}')=''))
         ORDER BY r.sort_order
        `,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: `Required pharmaceutical attributes are missing: ${missingRequired.rows.map((row) => row.attribute_key).join(', ')}.` }, 400);
      }
    }
    const eligibility = await client.query(
      `SELECT mc.slug AS category_slug, ${pharmaceuticalEligibilitySql('mp')} AS pharmaceutical_eligible
       FROM public.marketplace_products mp
       JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
       WHERE mp.id=$1`,
      [productId],
    );
    if (eligibility.rows[0]?.category_slug === 'pharmaceuticals'
      && p.marketplace_visible
      && eligibility.rows[0]?.pharmaceutical_eligible !== true) {
      await client.query('ROLLBACK');
      return json({ error: 'Pharmaceutical products require verified sale eligibility, non-prescription status, an allowed schedule and an approved classification before publication.' }, 400);
    }

    const hydrated = await client.query(
      `SELECT mp.*, mc.slug AS category_slug, mc.name AS category_name,
              msc.slug AS subcategory_slug, msc.name AS subcategory_name
       FROM public.marketplace_products mp
       JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
       JOIN public.marketplace_subcategories msc ON msc.id=mp.marketplace_subcategory_id
       WHERE mp.id=$1`,
      [productId],
    );
    const [variantRows, attributeRows] = await Promise.all([
      client.query(
        'SELECT id, marketplace_product_id, sku, name, price, options, is_active, sort_order FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 ORDER BY sort_order',
        [productId],
      ),
      client.query(
        `SELECT d.attribute_key, d.label, d.data_type, d.unit, d.validation,
                d.is_required, d.sort_order, d.is_active, v.value
         FROM public.marketplace_product_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         WHERE v.marketplace_product_id=$1 AND d.scope IN ('marketplace','system')`,
        [productId],
      ),
    ]);
    await client.query('COMMIT');
    return json({
      product: {
        ...hydrated.rows[0],
        variants: variantRows.rows,
        attributes: attributeRows.rows,
      },
    }, update ? 200 : 201);
  } catch(e) { await client.query('ROLLBACK').catch(()=>{}); if(e?.code==='23505') return json({ error:'Product or variant SKU is already in use.' },409); throw e; } finally { client.release(); }
}

async function remove(body) {
  if (!uuidPattern.test(String(body?.id||''))) return json({ error:'Valid product ID required.' },400);
  // Products can be referenced by historical order lines, analytics and inventory.
  // Archive from the active catalogue instead of deleting the underlying record.
  const result=await pool.query(
    'UPDATE public.marketplace_products SET is_active=FALSE, marketplace_visible=FALSE, updated_at=now() WHERE id=$1 RETURNING id,name,sku,is_active,marketplace_visible',
    [body.id],
  );
  return result.rowCount?json({archived:result.rows[0]}):json({error:'Product not found.'},404);
}

export default async (request) => {
  try {
    if (request.method==='GET') return await list(request);
    if (!['POST','PATCH','DELETE'].includes(request.method)) return json({error:'Method not allowed.'},405,{Allow:'GET, POST, PATCH, DELETE'});
    const auth=await superAdmin(request); if(auth.response) return auth.response;
    let body; try { body=await request.json(); } catch { return json({error:'Malformed JSON.'},400); }
    if(request.method==='DELETE') return await remove(body);
    if (request.method === 'PATCH' && body?.action === 'set-status') {
      if (!uuidPattern.test(String(body.id || '')) || typeof body.is_active !== 'boolean') {
        return json({ error: 'Valid product ID and status are required.' }, 400);
      }
      const updated = await pool.query(
        'UPDATE public.marketplace_products SET is_active=$1, updated_at=now() WHERE id=$2 RETURNING id,name,is_active',
        [body.is_active, body.id],
      );
      return updated.rowCount
        ? json({ product: updated.rows[0] })
        : json({ error: 'Product not found.' }, 404);
    }
    return await save(body,request.method==='PATCH');
  } catch(e) {
    console.error('[marketplace-products]',{code:e?.code||null,message:e?.message||'Unknown error'});
    return json({error:'Marketplace products are temporarily unavailable.'},500,{'Cache-Control':'no-store'});
  }
};
 + vals.length + ') AND mp.marketplace_visible IS TRUE AND mc.is_active IS TRUE AND mc.publication_status = \'published\' AND mc.audience_policy = \'general\' AND msc.is_active IS TRUE AND msc.publication_status = \'published\'');
    filters.push(`(mc.slug <> 'pharmaceuticals' OR ${pharmaceuticalEligibilitySql('mp')})`);
  }
  const cat = url.searchParams.get('category');
  const sub = url.searchParams.get('subcategory_id');
  if (cat) { vals.push(cat); filters.push('mc.slug = $' + vals.length); }
  if (sub && uuidPattern.test(sub)) { vals.push(sub); filters.push('mp.marketplace_subcategory_id = $' + vals.length); }
  const productColumns = adminScope
    ? 'mp.*'
    : `mp.id, mp.name, mp.sku, mp.description, mp.price, mp.image_url,
       mp.marketplace_category_id, mp.marketplace_subcategory_id,
       mp.is_active, mp.marketplace_visible, mp.sort_order,
       mp.is_featured, mp.is_recommended, mp.created_at, mp.updated_at`;
  const variantColumns = adminScope
    ? '*'
    : 'id, marketplace_product_id, sku, name, price, options, is_active, sort_order, created_at, updated_at';

  const result = await pool.query(`
    WITH sales AS (
      SELECT oi.marketplace_product_id,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled'),0)::int AS sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '7 days'),0)::int AS recent_sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '14 days' AND o.created_at < NOW()-INTERVAL '7 days'),0)::int AS previous_sales_count
      FROM public.marketplace_order_items oi
      JOIN public.marketplace_orders o ON o.id=oi.order_id
      WHERE o.is_test_data IS NOT TRUE
      GROUP BY oi.marketplace_product_id
    ),
    engagement AS (
      SELECT product_id,
        COUNT(*) FILTER (WHERE event_type IN ('click','save') AND created_at >= NOW()-INTERVAL '7 days')::int AS recent_engagement_count,
        COUNT(*) FILTER (WHERE event_type IN ('click','save') AND created_at >= NOW()-INTERVAL '14 days' AND created_at < NOW()-INTERVAL '7 days')::int AS previous_engagement_count
      FROM public.marketplace_discovery_events
      WHERE product_id IS NOT NULL AND created_at >= NOW()-INTERVAL '14 days'
      GROUP BY product_id
    )
    SELECT ${productColumns}, mc.slug AS category_slug, mc.name AS category_name,
      msc.slug AS subcategory_slug, msc.name AS subcategory_name,
      COALESCE(s.sales_count,0)::int AS sales_count,
      COALESCE(s.recent_sales_count,0)::int AS recent_sales_count,
      COALESCE(s.previous_sales_count,0)::int AS previous_sales_count,
      COALESCE(e.recent_engagement_count,0)::int AS recent_engagement_count,
      COALESCE(e.previous_engagement_count,0)::int AS previous_engagement_count,
      (COALESCE(s.recent_sales_count,0)*3 + COALESCE(e.recent_engagement_count,0)*2)::int AS trend_score,
      (COALESCE(s.previous_sales_count,0)*3 + COALESCE(e.previous_engagement_count,0)*2)::int AS previous_trend_score,
      COALESCE((SELECT new_arrivals_days FROM public.marketplace_discovery_engine_settings WHERE id=TRUE),30)::int AS new_arrivals_window_days
    FROM public.marketplace_products mp
    JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
    JOIN public.marketplace_subcategories msc ON msc.id=mp.marketplace_subcategory_id AND msc.marketplace_category_id=mc.id
    LEFT JOIN sales s ON s.marketplace_product_id=mp.id
    LEFT JOIN engagement e ON e.product_id=mp.id
    WHERE ` + filters.join(' AND ') + ' ORDER BY mc.sort_order,msc.sort_order,mp.sort_order,mp.created_at DESC', vals);
  const ids = result.rows.map(x => x.id);
  if (!ids.length) return json({ products: [] }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
  const [vr, ar] = await Promise.all([
    pool.query('SELECT ' + variantColumns + ' FROM public.marketplace_product_variants WHERE marketplace_product_id=ANY($1::uuid[])' + (adminScope ? '' : ' AND is_active IS TRUE') + ' ORDER BY sort_order', [ids]),
    pool.query("SELECT v.marketplace_product_id,d.attribute_key,d.label,d.data_type,d.unit,d.validation,d.is_required,d.sort_order,d.is_active,v.value FROM public.marketplace_product_attribute_values v JOIN public.product_attribute_definitions d ON d.id=v.definition_id AND d.scope IN ('marketplace','system')" + (adminScope ? '' : ' AND d.is_active IS TRUE') + " WHERE v.marketplace_product_id=ANY($1::uuid[])", [ids])
  ]);
  const vm = new Map(), am = new Map();
  for (const v of vr.rows) { const a=vm.get(v.marketplace_product_id)||[]; a.push(v); vm.set(v.marketplace_product_id,a); }
  for (const a of ar.rows) { const b=am.get(a.marketplace_product_id)||[]; b.push(a); am.set(a.marketplace_product_id,b); }
  return json({ products: result.rows.map(p => ({ ...p, variants: vm.get(p.id)||[], attributes: am.get(p.id)||[] })) }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
}

async function save(body, update) {
  const p = validate(body);
  if (typeof p === 'string') return json({ error: p }, 400);
  if (update && !uuidPattern.test(String(body.id || ''))) return json({ error: 'Valid product ID required.' }, 400);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const taxonomy = await client.query("SELECT mc.id category_id,ms.id subcategory_id,ms.slug subcategory_slug FROM public.marketplace_categories mc JOIN public.marketplace_subcategories ms ON ms.marketplace_category_id=mc.id WHERE mc.slug=$1 AND mc.is_active IS TRUE AND mc.publication_status='published' AND mc.audience_policy='general' AND ms.id=$2 AND ms.is_active IS TRUE AND ms.publication_status='published'", [p.category_slug,p.subcategory_id]);
    if (!taxonomy.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Category or subcategory unavailable.' }, 400); }
    const t=taxonomy.rows[0];
    const params=[p.name,p.sku,p.description,p.price,p.supplier_cost,p.image_url,t.category_id,t.subcategory_id,p.is_active,p.marketplace_visible,p.sort_order];
    let saved;
    if (update) {
      saved=await client.query('UPDATE public.marketplace_products SET name=$1,sku=$2,description=$3,price=$4,supplier_cost=$5,image_url=$6,marketplace_category_id=$7,marketplace_subcategory_id=$8,is_active=$9,marketplace_visible=$10,sort_order=$11,is_featured=$12,is_recommended=$13,updated_at=now() WHERE id=$14 RETURNING *',params.concat([p.is_featured,p.is_recommended,body.id]));
      if (!saved.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Product not found.' }, 404); }
    } else saved=await client.query("INSERT INTO public.marketplace_products(name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,is_featured,is_recommended,product_source) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'platform') RETURNING *",params.concat([p.is_featured,p.is_recommended]));
    const productId=saved.rows[0].id;
    // An omitted variants field means the caller is editing product-level
    // details only. Preserve existing variant IDs and inventory references.
    if (Array.isArray(body.variants)) {
      // Preserve variant identities because order lines and inventory records may
      // reference them. Omitted variants are retired, never physically deleted.
      await client.query(
        'UPDATE public.marketplace_product_variants SET is_active=FALSE, updated_at=now() WHERE marketplace_product_id=$1',
        [productId],
      );
      for (const [i,v] of p.variants.entries()) {
        const variant = await client.query(
          `INSERT INTO public.marketplace_product_variants AS existing
             (marketplace_product_id,sku,name,price,supplier_cost,options,sort_order,is_active)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (sku) DO UPDATE SET
             name=EXCLUDED.name,
             price=EXCLUDED.price,
             supplier_cost=EXCLUDED.supplier_cost,
             options=EXCLUDED.options,
             sort_order=EXCLUDED.sort_order,
             is_active=EXCLUDED.is_active,
             updated_at=now()
           WHERE existing.marketplace_product_id=EXCLUDED.marketplace_product_id
           RETURNING id`,
          [productId,v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false],
        );
        if (!variant.rowCount) {
          throw Object.assign(new Error('Variant SKU is already assigned to another product.'), { code: '23505' });
        }
      }
    }
    for (const [i,a] of p.attributes.entries()) {
      const systemDefinition = await client.query(
        "SELECT id,data_type,validation FROM public.product_attribute_definitions WHERE attribute_key=$1 AND scope='system' AND is_active IS TRUE",
        [a.key],
      );
      let definitionId;
      if (systemDefinition.rowCount) {
        if (systemDefinition.rows[0].data_type !== a.data_type
          || !isValidSystemAttributeValue(systemDefinition.rows[0], a.value)) {
          await client.query('ROLLBACK');
          return json({ error: `Attribute value is invalid for ${a.key}.` }, 400);
        }
        await client.query(
          `DELETE FROM public.marketplace_product_attribute_values pav
           USING public.product_attribute_definitions pad
           WHERE pav.definition_id=pad.id
             AND pav.marketplace_product_id=$1
             AND pad.scope='marketplace'
             AND pad.attribute_key=$2`,
          [productId,a.key],
        );
        definitionId = systemDefinition.rows[0].id;
      } else {
        const createdDefinition = await client.query(
          "INSERT INTO public.product_attribute_definitions(attribute_key,label,data_type,scope,marketplace_product_id,unit,validation,is_required,sort_order,is_active) VALUES($1,$2,$3,'marketplace',$4,$5,$6,$7,$8,$9) ON CONFLICT (marketplace_product_id,attribute_key) WHERE scope='marketplace' DO UPDATE SET label=EXCLUDED.label,data_type=EXCLUDED.data_type,unit=EXCLUDED.unit,validation=EXCLUDED.validation,is_required=EXCLUDED.is_required,sort_order=EXCLUDED.sort_order,is_active=EXCLUDED.is_active RETURNING id",
          [a.key,a.label.trim(),a.data_type,productId,a.unit||null,JSON.stringify(a.validation||{}),Boolean(a.required),Number.isInteger(a.sort_order)?a.sort_order:i,a.is_active!==false],
        );
        definitionId = createdDefinition.rows[0].id;
      }
      await client.query(
        'INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) VALUES($1,$2,$3) ON CONFLICT(marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',
        [productId,definitionId,JSON.stringify(a.value)],
      );
    }
    if (p.category_slug === 'pharmaceuticals') {
      const missingRequired = await client.query(
        `SELECT d.attribute_key
         FROM public.marketplace_attribute_rules r
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_product_attribute_values v
           ON v.definition_id=d.id AND v.marketplace_product_id=$1
         WHERE r.marketplace_category_id=$2
           AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
           AND r.is_active IS TRUE AND r.is_required IS TRUE
           AND (v.id IS NULL OR v.value IS NULL OR v.value='null'::jsonb OR v.value='""'::jsonb OR (jsonb_typeof(v.value)='string' AND btrim(v.value #>> '{}')=''))
         ORDER BY r.sort_order
        `,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: `Required pharmaceutical attributes are missing: ${missingRequired.rows.map((row) => row.attribute_key).join(', ')}.` }, 400);
      }
    }
    const eligibility = await client.query(
      `SELECT mc.slug AS category_slug, ${pharmaceuticalEligibilitySql('mp')} AS pharmaceutical_eligible
       FROM public.marketplace_products mp
       JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
       WHERE mp.id=$1`,
      [productId],
    );
    if (eligibility.rows[0]?.category_slug === 'pharmaceuticals'
      && p.marketplace_visible
      && eligibility.rows[0]?.pharmaceutical_eligible !== true) {
      await client.query('ROLLBACK');
      return json({ error: 'Pharmaceutical products require verified sale eligibility, non-prescription status, an allowed schedule and an approved classification before publication.' }, 400);
    }

    const hydrated = await client.query(
      `SELECT mp.*, mc.slug AS category_slug, mc.name AS category_name,
              msc.slug AS subcategory_slug, msc.name AS subcategory_name
       FROM public.marketplace_products mp
       JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
       JOIN public.marketplace_subcategories msc ON msc.id=mp.marketplace_subcategory_id
       WHERE mp.id=$1`,
      [productId],
    );
    const [variantRows, attributeRows] = await Promise.all([
      client.query(
        'SELECT id, marketplace_product_id, sku, name, price, options, is_active, sort_order FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 ORDER BY sort_order',
        [productId],
      ),
      client.query(
        `SELECT d.attribute_key, d.label, d.data_type, d.unit, d.validation,
                d.is_required, d.sort_order, d.is_active, v.value
         FROM public.marketplace_product_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         WHERE v.marketplace_product_id=$1 AND d.scope IN ('marketplace','system')`,
        [productId],
      ),
    ]);
    await client.query('COMMIT');
    return json({
      product: {
        ...hydrated.rows[0],
        variants: variantRows.rows,
        attributes: attributeRows.rows,
      },
    }, update ? 200 : 201);
  } catch(e) { await client.query('ROLLBACK').catch(()=>{}); if(e?.code==='23505') return json({ error:'Product or variant SKU is already in use.' },409); throw e; } finally { client.release(); }
}

async function remove(body) {
  if (!uuidPattern.test(String(body?.id||''))) return json({ error:'Valid product ID required.' },400);
  // Products can be referenced by historical order lines, analytics and inventory.
  // Archive from the active catalogue instead of deleting the underlying record.
  const result=await pool.query(
    'UPDATE public.marketplace_products SET is_active=FALSE, marketplace_visible=FALSE, updated_at=now() WHERE id=$1 RETURNING id,name,sku,is_active,marketplace_visible',
    [body.id],
  );
  return result.rowCount?json({archived:result.rows[0]}):json({error:'Product not found.'},404);
}

export default async (request) => {
  try {
    if (request.method==='GET') return await list(request);
    if (!['POST','PATCH','DELETE'].includes(request.method)) return json({error:'Method not allowed.'},405,{Allow:'GET, POST, PATCH, DELETE'});
    const auth=await superAdmin(request); if(auth.response) return auth.response;
    let body; try { body=await request.json(); } catch { return json({error:'Malformed JSON.'},400); }
    if(request.method==='DELETE') return await remove(body);
    if (request.method === 'PATCH' && body?.action === 'set-status') {
      if (!uuidPattern.test(String(body.id || '')) || typeof body.is_active !== 'boolean') {
        return json({ error: 'Valid product ID and status are required.' }, 400);
      }
      const updated = await pool.query(
        'UPDATE public.marketplace_products SET is_active=$1, updated_at=now() WHERE id=$2 RETURNING id,name,is_active',
        [body.is_active, body.id],
      );
      return updated.rowCount
        ? json({ product: updated.rows[0] })
        : json({ error: 'Product not found.' }, 404);
    }
    return await save(body,request.method==='PATCH');
  } catch(e) {
    console.error('[marketplace-products]',{code:e?.code||null,message:e?.message||'Unknown error'});
    return json({error:'Marketplace products are temporarily unavailable.'},500,{'Cache-Control':'no-store'});
  }
};
