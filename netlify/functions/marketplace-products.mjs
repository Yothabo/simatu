import { Pool } from 'pg';
import { canViewMarketplaceTestFixtures } from './_shared/marketplace-test-fixtures.mjs';

import { requireAdmin } from './_shared/auth.mjs';
import { pharmaceuticalEligibilitySql } from './_shared/pharmaceutical-eligibility.mjs';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({ connectionString: runtimeDatabaseUrl(), ssl: marketplaceDbSsl(), max: 2, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers });
const imageUrlValid = (value) => { try { return ['https:', 'http:'].includes(new URL(value).protocol); } catch { return false; } };

export function isValidSystemAttributeValue(definition, value) {
  const validation = definition.validation && typeof definition.validation === 'object'
    ? definition.validation
    : {};
  if (value == null) return false;
  const allowedValues = Array.isArray(validation.options)
    ? validation.options.map((option) => typeof option === 'string' ? option : option?.value)
    : Array.isArray(validation.values) ? validation.values : null;
  switch (definition.data_type) {
    case 'text':
      return typeof value === 'string'
        && value.trim().length > 0
        && (typeof validation.minLength !== 'number' || value.length >= validation.minLength)
        && (typeof validation.maxLength !== 'number' || value.length <= validation.maxLength);
    case 'boolean':
      return typeof value === 'boolean';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
        && (validation.integer !== true || Number.isInteger(value))
        && (typeof validation.minimum !== 'number' || value >= validation.minimum)
        && (typeof validation.maximum !== 'number' || value <= validation.maximum);
    case 'select':
      return typeof value === 'string' && Boolean(allowedValues?.includes(value));
    case 'multi_select':
      return Array.isArray(value)
        && value.every((entry) => typeof entry === 'string' && entry.length > 0)
        && new Set(value).size === value.length
        && (!allowedValues || value.every((entry) => allowedValues.includes(entry)));
    case 'measurement': {
      if (typeof value !== 'string' || !value.trim()
        || (typeof validation.maxLength === 'number' && value.length > validation.maxLength)) return false;
      const allowedUnits = Array.isArray(validation.allowUnits) ? validation.allowUnits : null;
      if (!allowedUnits) return true;
      const match = value.trim().match(/^\d+(?:\.\d+)?\s*([a-zA-Z]+)$/);
      return Boolean(match && allowedUnits.includes(match[1].toLowerCase()));
    }
    case 'date':
      return typeof value === 'string'
        && /^\d{4}-\d{2}-\d{2}$/.test(value)
        && !Number.isNaN(Date.parse(value));
    default:
      return false;
  }
}

function validate(body) {
  const p = {
    name: typeof body?.name === 'string' ? body.name.trim() : '',
    sku: typeof body?.sku === 'string' ? body.sku.trim().toUpperCase() : '',
    description: typeof body?.description === 'string' ? body.description.trim() : '',
    public_description: typeof body?.public_description === 'string' ? body.public_description.trim() : '',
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
  if (p.description.length > 20000) return 'Internal notes are too long.';
  if (p.public_description.length > 10000) return 'Public description is too long.';
  if (!Array.isArray(p.variants) || p.variants.length > 100) return 'Variants must be a list of up to 100 entries.';
  if (!Array.isArray(p.attributes) || p.attributes.length > 100) return 'Attributes must be a list of up to 100 entries.';
  for (const v of p.variants) {
    if (!v || typeof v.sku !== 'string' || !/^[A-Z0-9][A-Z0-9._/-]*$/i.test(v.sku.trim())
      || !Number.isFinite(Number(v.price)) || Number(v.price) < 0 || Number(v.price) > 1000000
      || (v.supplier_cost != null && (!Number.isFinite(Number(v.supplier_cost)) || Number(v.supplier_cost) < 0 || Number(v.supplier_cost) > 1000000))
      || !v.options || typeof v.options !== 'object' || Array.isArray(v.options)
      || (v.id != null && !uuidPattern.test(String(v.id)))
      || (v.attributes != null && (!Array.isArray(v.attributes) || v.attributes.length > 100))) {
      return 'Each variant requires a valid SKU, price, and options object.';
    }
    const keys = [];
    for (const attribute of v.attributes || []) {
      if (!attribute || typeof attribute.key !== 'string' || !/^[a-z][a-z0-9_]{0,79}$/.test(attribute.key)
        || !['text','number','boolean','date','measurement','select','multi_select'].includes(attribute.data_type)
        || !Object.hasOwn(attribute, 'value')) return 'Invalid variant attribute.';
      keys.push(attribute.key);
    }
    if (new Set(keys).size !== keys.length) return 'Variant attribute keys must be unique.';
  }
  const variantSkus = p.variants.map((v) => typeof v?.sku === 'string' ? v.sku.trim().toUpperCase() : '');
  if (new Set(variantSkus).size !== variantSkus.length) return 'Variant SKUs must be unique within a product.';
  const variantIds = p.variants.map((v) => v.id).filter(Boolean);
  if (new Set(variantIds).size !== variantIds.length) return 'A variant cannot be submitted more than once.';
  for (const a of p.attributes) if (!a || typeof a.key !== 'string' || !/^[a-z][a-z0-9_]{0,79}$/.test(a.key) || typeof a.label !== 'string' || !a.label.trim() || !['text','number','boolean','date','measurement','select','multi_select'].includes(a.data_type) || !Object.hasOwn(a,'value')) return 'Invalid product attribute.';
  return p;
}

async function superAdmin(request) {
  const admin = await requireAdmin(request, pool);
  if (!admin) return { response: json({ error: 'Authentication required.' }, 401) };
  if (admin.role !== 'super_admin') return { response: json({ error: 'Super Admin access required.' }, 403) };
  return { admin };
}

async function listAttributeDefinitions(request) {
  const auth = await superAdmin(request);
  if (auth.response) return auth.response;
  const url = new URL(request.url);
  const categorySlug = url.searchParams.get('category') || '';
  const subcategoryId = url.searchParams.get('subcategory_id') || '';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(categorySlug) || !uuidPattern.test(subcategoryId)) {
    return json({ error: 'A valid marketplace category and subcategory are required.' }, 400, {
      'Cache-Control': 'private, no-store',
    });
  }
  const result = await pool.query(
    `SELECT DISTINCT ON (d.id)
       d.id, d.attribute_key, d.label, d.data_type, d.unit, d.validation,
       (r.is_required OR d.is_required) AS is_required,
       r.is_filterable, r.show_on_card, r.show_in_detail,
       r.is_variant_defining, r.validation_override, r.sort_order
     FROM public.marketplace_attribute_rules r
     JOIN public.marketplace_categories mc
       ON mc.id = r.marketplace_category_id
     JOIN public.marketplace_subcategories msc
       ON msc.id = r.marketplace_subcategory_id
       OR (r.marketplace_subcategory_id IS NULL
         AND msc.marketplace_category_id = r.marketplace_category_id)
     JOIN public.product_attribute_definitions d
       ON d.id = r.definition_id
     WHERE mc.slug = $1
       AND mc.is_active IS TRUE
       AND mc.publication_status = 'published'
       AND mc.audience_policy = 'general'
       AND msc.id = $2
       AND msc.marketplace_category_id = mc.id
       AND msc.is_active IS TRUE
       AND msc.publication_status = 'published'
       AND r.is_active IS TRUE
       AND d.is_active IS TRUE
       AND d.scope = 'system'
     ORDER BY d.id, (r.marketplace_subcategory_id IS NOT NULL) DESC, r.sort_order`,
    [categorySlug, subcategoryId],
  );
  return json({ attributes: result.rows }, 200, { 'Cache-Control': 'private, no-store' });
}

async function list(request) {
  const url = new URL(request.url);
  const adminScope = url.searchParams.get('scope') === 'admin';
  if (adminScope) { const auth = await superAdmin(request); if (auth.response) return auth.response; }
  const includeTestMetrics = adminScope
    ? canViewMarketplaceTestFixtures()
    : canViewMarketplaceTestFixtures()
      && process.env.MARKETPLACE_PAYMENT_PROVIDER === 'simulated'
      && process.env.MARKETPLACE_ALLOW_SIMULATED_PAYMENTS === 'true';
  const testBatchId = process.env.MARKETPLACE_PAYMENT_TEST_BATCH_ID || 'marketplace-payment-simulation';
  const filters = adminScope
    ? (canViewMarketplaceTestFixtures() ? ['TRUE'] : ['mp.is_test_data IS NOT TRUE AND mp.test_batch_id IS NULL'])
    : ['mp.is_active IS TRUE'];
  const vals = [includeTestMetrics, testBatchId];
  if (!adminScope) {
    // Public test products are discoverable only in explicitly enabled Beta simulation.
    filters.push(`((mp.is_test_data IS NOT TRUE AND mp.test_batch_id IS NULL AND mp.marketplace_visible IS TRUE) OR (mp.is_test_data IS TRUE AND $1::boolean IS TRUE AND mp.test_batch_id = $2))`);
    filters.push("mc.is_active IS TRUE AND mc.publication_status = 'published' AND mc.audience_policy = 'general' AND msc.is_active IS TRUE AND msc.publication_status = 'published'");
    // Synthetic pharmacy fixtures may render and participate in simulated Beta checkout.
    // Every non-test pharmaceutical listing still passes the full regulatory sale gate.
    filters.push(`(mc.slug <> 'pharmaceuticals' OR (mp.is_test_data IS TRUE AND $1::boolean IS TRUE AND mp.test_batch_id = $2) OR ${pharmaceuticalEligibilitySql('mp')})`);
  }
  const requestedId = url.searchParams.get('id');
  if (requestedId) {
    if (!uuidPattern.test(requestedId)) return json({ error: 'A valid product ID is required.' }, 400, { 'Cache-Control': 'private, no-store' });
    vals.push(requestedId);
    filters.push('mp.id = 
  const productColumns = adminScope
    ? 'mp.*'
    : `mp.id, mp.name, mp.public_description AS description, mp.price, mp.image_url,
       mp.marketplace_category_id, mp.marketplace_subcategory_id,
       mp.is_active,
       CASE WHEN mp.is_test_data IS TRUE THEN TRUE ELSE mp.marketplace_visible END AS marketplace_visible,
       mp.sort_order, mp.is_featured, mp.is_recommended, mp.created_at, mp.updated_at`;
  const variantColumns = adminScope
    ? '*'
    : 'id, marketplace_product_id, name, price, is_active, sort_order';

  const result = await pool.query(`
    WITH sales AS (
      SELECT oi.marketplace_product_id,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled'),0)::int AS sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '7 days'),0)::int AS recent_sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '14 days' AND o.created_at < NOW()-INTERVAL '7 days'),0)::int AS previous_sales_count
      FROM public.marketplace_order_items oi
      JOIN public.marketplace_orders o ON o.id=oi.order_id
      WHERE (o.is_test_data IS NOT TRUE AND o.test_batch_id IS NULL) OR (o.is_test_data IS TRUE AND $1::boolean IS TRUE AND o.test_batch_id = $2)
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
  const publicAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, v.value, visibility.show_on_card, visibility.show_in_detail
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d
      ON d.id = v.definition_id
     AND d.scope = 'system'
     AND d.is_active IS TRUE
    JOIN public.marketplace_products mp
      ON mp.id = v.marketplace_product_id
    JOIN LATERAL (
      SELECT r.show_on_card, r.show_in_detail, r.is_variant_defining, r.validation_override
      FROM public.marketplace_attribute_rules r
      WHERE r.definition_id = d.id
        AND r.marketplace_category_id = mp.marketplace_category_id
        AND (r.marketplace_subcategory_id IS NULL
          OR r.marketplace_subcategory_id = mp.marketplace_subcategory_id)
        AND r.is_active IS TRUE
      ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
      LIMIT 1
    ) visibility ON (visibility.show_in_detail IS TRUE OR visibility.show_on_card IS TRUE)
      AND visibility.is_variant_defining IS NOT TRUE
    LEFT JOIN LATERAL (
      SELECT e.decision, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL
        AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC
      LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND (
        COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
        OR (verification.decision='verified' AND verification.value_snapshot=v.value)
      )
  `;
  const adminAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, d.validation, d.is_required, d.sort_order, d.is_active, v.value,
           verification.decision AS verification_decision,
           verification.verifier_id, verification.verifier_email,
           verification.created_at AS verification_created_at,
           verification.evidence_reference, verification.notes AS verification_notes,
           verification.value_snapshot AS verification_value_snapshot
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d ON d.id = v.definition_id
    JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
    LEFT JOIN LATERAL (
      SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
             e.evidence_reference, e.notes, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND d.scope IN ('marketplace', 'system')
      AND (
        d.scope = 'marketplace'
        OR EXISTS (
          SELECT 1 FROM public.marketplace_attribute_rules r
          WHERE r.id = (
              SELECT applicable.id
              FROM public.marketplace_attribute_rules applicable
              WHERE applicable.definition_id=d.id
                AND applicable.marketplace_category_id=mp.marketplace_category_id
                AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                AND applicable.is_active IS TRUE
              ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
              LIMIT 1
            )
            AND r.is_variant_defining IS NOT TRUE
        )
      )
  `;
  const [vr, ar, varr] = await Promise.all([
    pool.query('SELECT ' + variantColumns + ' FROM public.marketplace_product_variants WHERE marketplace_product_id=ANY($1::uuid[])' + (adminScope ? '' : ' AND is_active IS TRUE') + ' ORDER BY sort_order', [ids]),
    pool.query(adminScope ? adminAttributeSql : publicAttributeSql, [ids]),
    pool.query(
      adminScope
        ? `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, d.validation, v.value,
                  verification.decision AS verification_decision,
                  verification.verifier_id, verification.verifier_email,
                  verification.created_at AS verification_created_at,
                  verification.evidence_reference, verification.notes AS verification_notes,
                  verification.value_snapshot AS verification_value_snapshot
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
           LEFT JOIN LATERAL (
             SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                    e.evidence_reference, e.notes, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC LIMIT 1
           ) verification ON TRUE
           JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND d.scope = 'system' AND d.is_active IS TRUE
             AND EXISTS (
               SELECT 1 FROM public.marketplace_attribute_rules r
               WHERE r.id = (
                   SELECT applicable.id
                   FROM public.marketplace_attribute_rules applicable
                   WHERE applicable.definition_id=d.id
                     AND applicable.marketplace_category_id=mp.marketplace_category_id
                     AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                     AND applicable.is_active IS TRUE
                   ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 )
                 AND r.is_variant_defining IS TRUE
             )`
        : `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, v.value
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
             AND d.scope = 'system' AND d.is_active IS TRUE
           JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
           JOIN LATERAL (
             SELECT r.show_in_detail, r.validation_override
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=mp.marketplace_category_id
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=mp.marketplace_subcategory_id)
               AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
             ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
             LIMIT 1
           ) visibility ON visibility.show_in_detail IS TRUE
           LEFT JOIN LATERAL (
             SELECT e.decision, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id
               AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC
             LIMIT 1
           ) verification ON TRUE
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND (
               COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
               OR (verification.decision='verified' AND verification.value_snapshot=v.value)
             )`,
      [ids],
    )
  ]);
  const vm = new Map(), am = new Map(), vam = new Map();
  for (const v of vr.rows) { const a=vm.get(v.marketplace_product_id)||[]; a.push(v); vm.set(v.marketplace_product_id,a); }
  for (const a of ar.rows) { const b=am.get(a.marketplace_product_id)||[]; b.push(a); am.set(a.marketplace_product_id,b); }
  for (const a of varr.rows) { const b=vam.get(a.marketplace_variant_id)||[]; b.push(a); vam.set(a.marketplace_variant_id,b); }
  return json({ products: result.rows.map(p => {
    const resolvedAttributes = am.get(p.id) || [];
    return {
      ...p,
      variants: (vm.get(p.id) || []).map(variant => ({
        ...variant,
        attributes: (vam.get(variant.id) || []).map(({ marketplace_product_id, marketplace_variant_id, ...attribute }) => attribute),
      })),
      attributes: adminScope
        ? resolvedAttributes
        : resolvedAttributes.filter(attribute => attribute.show_in_detail === true),
      ...(!adminScope ? {
        cardAttributes: resolvedAttributes.filter(attribute => attribute.show_on_card === true),
      } : {}),
    };
  }) }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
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
      saved=await client.query('UPDATE public.marketplace_products SET name=$1,sku=$2,description=$3,price=$4,supplier_cost=$5,image_url=$6,marketplace_category_id=$7,marketplace_subcategory_id=$8,is_active=$9,marketplace_visible=$10,sort_order=$11,is_featured=$12,is_recommended=$13,public_description=$14,updated_at=now() WHERE id=$15 RETURNING *',params.concat([p.is_featured,p.is_recommended,p.public_description,body.id]));
      if (!saved.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Product not found.' }, 404); }
    } else saved=await client.query("INSERT INTO public.marketplace_products(name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,is_featured,is_recommended,product_source,public_description) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'platform',$14) RETURNING *",params.concat([p.is_featured,p.is_recommended,p.public_description]));
    const productId=saved.rows[0].id;
    // An omitted variants field means the caller is editing product-level
    // details only. Preserve existing variant IDs and inventory references.
    if (Array.isArray(body.variants)) {
      // Retire omitted variants only after the supplied IDs have been reconciled.
      await client.query(
        'UPDATE public.marketplace_product_variants SET is_active=FALSE, updated_at=now() WHERE marketplace_product_id=$1',
        [productId],
      );
      for (const [i,v] of p.variants.entries()) {
        const variant = v.id && uuidPattern.test(String(v.id))
          ? await client.query(
              `UPDATE public.marketplace_product_variants
               SET sku=$1,name=$2,price=$3,supplier_cost=$4,options=$5,sort_order=$6,is_active=$7,updated_at=now()
               WHERE id=$8 AND marketplace_product_id=$9 RETURNING id`,
              [v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false,v.id,productId],
            )
          : await client.query(
              `INSERT INTO public.marketplace_product_variants
                 (marketplace_product_id,sku,name,price,supplier_cost,options,sort_order,is_active)
               VALUES($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (sku) DO UPDATE SET
                 name=EXCLUDED.name, price=EXCLUDED.price, supplier_cost=EXCLUDED.supplier_cost,
                 options=EXCLUDED.options, sort_order=EXCLUDED.sort_order,
                 is_active=EXCLUDED.is_active, updated_at=now()
               WHERE marketplace_product_variants.marketplace_product_id=EXCLUDED.marketplace_product_id
               RETURNING id`,
              [productId,v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false],
            );
        if (!variant.rowCount) {
          throw Object.assign(new Error('Variant ID or SKU is invalid or belongs to another product.'), { code: '23505' });
        }
        const variantId = variant.rows[0].id;
        if (Array.isArray(v.attributes)) {
          // Replace only editable values. Verified-only values and their audit
          // snapshots remain intact until the dedicated verification workflow changes them.
          await client.query(
            `DELETE FROM public.marketplace_variant_attribute_values av
             USING public.product_attribute_definitions d
             WHERE av.definition_id=d.id AND av.marketplace_variant_id=$1
               AND NOT EXISTS (
                 SELECT 1
                 FROM LATERAL (
                   SELECT r.is_variant_defining, r.validation_override
                   FROM public.marketplace_attribute_rules r
                   WHERE r.definition_id=d.id
                     AND r.marketplace_category_id=$2
                     AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                     AND r.is_active IS TRUE
                   ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 ) applicable
                 WHERE applicable.is_variant_defining IS TRUE
                   AND COALESCE((d.validation || applicable.validation_override)->>'verifiedOnly','false') = 'true'
               )`,
            [variantId,t.category_id,t.subcategory_id],
          );
          for (const attribute of v.attributes) {
            const definition = await client.query(
              `SELECT d.id, d.data_type, d.validation, r.validation_override
               FROM public.product_attribute_definitions d
               JOIN public.marketplace_attribute_rules r
                 ON r.definition_id=d.id AND r.marketplace_category_id=$2
                AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
               WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
               ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
              [attribute.key,t.category_id,t.subcategory_id],
            );
            if (!definition.rowCount || definition.rows[0].data_type !== attribute.data_type
              || !isValidSystemAttributeValue({
                data_type: definition.rows[0].data_type,
                validation: { ...(definition.rows[0].validation || {}), ...(definition.rows[0].validation_override || {}) },
              }, attribute.value)) {
              await client.query('ROLLBACK');
              return json({ error: `Variant attribute is invalid or not allowed: ${attribute.key}.` }, 400);
            }
            await client.query(
              `INSERT INTO public.marketplace_variant_attribute_values
               (marketplace_product_id,marketplace_variant_id,definition_id,value)
               VALUES($1,$2,$3,$4)
               ON CONFLICT (marketplace_variant_id,definition_id)
               DO UPDATE SET value=EXCLUDED.value,updated_at=now()`,
              [productId,variantId,definition.rows[0].id,JSON.stringify(attribute.value)],
            );
          }
        }
      }
      const missingVariantRequired = await client.query(
        `SELECT v.id, v.sku, d.attribute_key
         FROM public.marketplace_product_variants v
         JOIN public.marketplace_attribute_rules r
           ON r.marketplace_category_id=$2
          AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
          AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_variant_attribute_values av
           ON av.marketplace_variant_id=v.id AND av.definition_id=d.id
         WHERE v.marketplace_product_id=$1 AND v.is_active IS TRUE
           AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (av.id IS NULL OR av.value IS NULL OR av.value='null'::jsonb
             OR av.value='\"\"'::jsonb
             OR (jsonb_typeof(av.value)='string' AND btrim(av.value #>> '{}')=''))`,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingVariantRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'Required variant attributes are missing: ' + missingVariantRequired.rows.map(row => row.sku + ':' + row.attribute_key).join(', ') + '.' }, 400);
      }
    }
    if (Array.isArray(body.attributes)) {
      // Replace only attributes applicable to this product's current taxonomy.
      // Values from other categories remain preserved but are never publicly resolved.
      await client.query(
        `DELETE FROM public.marketplace_product_attribute_values pav
         USING public.product_attribute_definitions d
         WHERE pav.definition_id = d.id
           AND pav.marketplace_product_id = $1
           AND d.scope = 'system'
           AND NOT EXISTS (
             SELECT 1
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=$2
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
               AND r.is_active IS TRUE
               AND r.is_variant_defining IS NOT TRUE
           )`,
        [productId, t.category_id, t.subcategory_id],
      );
    }
    for (const a of p.attributes) {
      const systemDefinition = await client.query(
        "SELECT id,data_type,validation FROM public.product_attribute_definitions WHERE attribute_key=$1 AND scope='system' AND is_active IS TRUE",
        [a.key],
      );
      let definitionId;
      if (systemDefinition.rowCount) {
        const applicableRule = await client.query(
          `SELECT validation_override, is_variant_defining
           FROM public.marketplace_attribute_rules
           WHERE definition_id = $1
             AND marketplace_category_id = $2
             AND (marketplace_subcategory_id IS NULL OR marketplace_subcategory_id = $3)
             AND is_active IS TRUE
           ORDER BY (marketplace_subcategory_id IS NOT NULL) DESC
           LIMIT 1`,
          [systemDefinition.rows[0].id, t.category_id, t.subcategory_id],
        );
        const definition = {
          ...systemDefinition.rows[0],
          validation: {
            ...(systemDefinition.rows[0].validation || {}),
            ...(applicableRule.rows[0]?.validation_override || {}),
          },
        };
        if (!applicableRule.rowCount
          || applicableRule.rows[0].is_variant_defining === true
          || systemDefinition.rows[0].data_type !== a.data_type
          || !isValidSystemAttributeValue(definition, a.value)) {
          await client.query('ROLLBACK');
          return json({ error: `Attribute value is invalid or not allowed for this category: ${a.key}.` }, 400);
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
        await client.query('ROLLBACK');
        return json({ error: `Unknown or inactive marketplace attribute: ${a.key}.` }, 400);
      }
      await client.query(
        'INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) VALUES($1,$2,$3) ON CONFLICT(marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',
        [productId,definitionId,JSON.stringify(a.value)],
      );
    }
    {
      const missingRequired = await client.query(
        `SELECT d.attribute_key
         FROM public.marketplace_attribute_rules r
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_product_attribute_values v
           ON v.definition_id=d.id AND v.marketplace_product_id=$1
         WHERE r.marketplace_category_id=$2
           AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
           AND r.is_active IS TRUE AND r.is_variant_defining IS NOT TRUE AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (v.id IS NULL OR v.value IS NULL OR v.value='null'::jsonb OR v.value='""'::jsonb OR (jsonb_typeof(v.value)='string' AND btrim(v.value #>> '{}')=''))
         ORDER BY r.sort_order
        `,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: `Required product attributes are missing: ${missingRequired.rows.map((row) => row.attribute_key).join(', ')}.` }, 400);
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
    const [variantRows, attributeRows, variantAttributeRows] = await Promise.all([
      client.query(
        'SELECT id, marketplace_product_id, sku, name, price, supplier_cost, options, is_active, sort_order FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 ORDER BY sort_order',
        [productId],
      ),
      client.query(
        `SELECT d.attribute_key, d.label, d.data_type, d.unit, d.validation,
                d.is_required, d.sort_order, d.is_active, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_product_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id IS NULL
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         WHERE v.marketplace_product_id=$1 AND (
           d.scope='marketplace'
           OR EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=$2
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=$3)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS NOT TRUE
           )
         )`,
        [productId,t.category_id,t.subcategory_id],
      ),
      client.query(
        `SELECT v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit,
                d.validation, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_variant_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id=v.marketplace_variant_id
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
         WHERE v.marketplace_product_id=$1 AND d.scope='system'
           AND EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=mp.marketplace_category_id
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS TRUE
           )`,
        [productId],
      ),
    ]);
    await client.query('COMMIT');
    return json({
      product: {
        ...hydrated.rows[0],
        variants: variantRows.rows.map(variant => ({ ...variant, attributes: variantAttributeRows.rows.filter(attribute => attribute.marketplace_variant_id === variant.id).map(({ marketplace_variant_id, ...attribute }) => attribute) })),
        attributes: attributeRows.rows,
      },
    }, update ? 200 : 201);
  } catch(e) { await client.query('ROLLBACK').catch(()=>{}); if(e?.code==='23505') return json({ error:'Product or variant SKU is already in use.' },409); throw e; } finally { client.release(); }
}

async function verifyAttribute(body, admin) {
  const productId = String(body?.product_id || '');
  const variantId = body?.variant_id == null ? null : String(body.variant_id);
  const attributeKey = String(body?.attribute_key || '');
  const decision = body?.decision;
  const evidenceReference = typeof body?.evidence_reference === 'string' ? body.evidence_reference.trim() : '';
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

  if (!uuidPattern.test(productId) || (variantId && !uuidPattern.test(variantId))
    || !/^[a-z][a-z0-9_]{0,79}$/.test(attributeKey)
    || !['verified', 'rejected'].includes(decision)
    || evidenceReference.length < 3 || evidenceReference.length > 2048
    || notes.length > 2000) {
    return json({ error: 'A valid product, attribute, decision and evidence reference are required.' }, 400, {
      'Cache-Control': 'private, no-store',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const product = await client.query(
      'SELECT marketplace_category_id, marketplace_subcategory_id FROM public.marketplace_products WHERE id=$1 FOR UPDATE',
      [productId],
    );
    if (!product.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Product not found.' }, 404, { 'Cache-Control': 'private, no-store' });
    }
    const taxonomy = product.rows[0];
    const definition = await client.query(
      `SELECT d.id, d.validation, r.validation_override, r.is_variant_defining
       FROM public.product_attribute_definitions d
       JOIN public.marketplace_attribute_rules r
         ON r.definition_id=d.id AND r.marketplace_category_id=$2
        AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
        AND r.is_active IS TRUE
       WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
       ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
      [attributeKey, taxonomy.marketplace_category_id, taxonomy.marketplace_subcategory_id],
    );
    if (!definition.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'This attribute is not applicable to the product taxonomy.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const rule = definition.rows[0];
    const validation = { ...(rule.validation || {}), ...(rule.validation_override || {}) };
    if (validation.verifiedOnly !== true) {
      await client.query('ROLLBACK');
      return json({ error: 'Only attributes marked as requiring independent verification can be verified here.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    let valueResult;
    if (variantId) {
      if (rule.is_variant_defining !== true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute belongs to the parent product, not a variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_variant_attribute_values WHERE marketplace_product_id=$1 AND marketplace_variant_id=$2 AND definition_id=$3',
        [productId, variantId, rule.id],
      );
    } else {
      if (rule.is_variant_defining === true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute must be verified against a specific variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_product_attribute_values WHERE marketplace_product_id=$1 AND definition_id=$2',
        [productId, rule.id],
      );
    }
    if (!valueResult.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Enter an attribute value before recording its verification.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const verifierId = uuidPattern.test(String(admin?.id || '')) ? admin.id : null;
    const verifierEmail = typeof admin?.email === 'string' ? admin.email : null;
    const inserted = await client.query(
      `INSERT INTO public.marketplace_attribute_verification_events
       (marketplace_product_id, marketplace_variant_id, definition_id, owner_scope,
        value_snapshot, decision, verifier_id, verifier_email, evidence_reference, notes)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING decision, verifier_id, verifier_email, created_at,
                 evidence_reference, value_snapshot`,
      [productId, variantId, rule.id, variantId ? 'variant' : 'product',
        JSON.stringify(valueResult.rows[0].value), decision, verifierId, verifierEmail,
        evidenceReference, notes || null],
    );
    await client.query('COMMIT');
    return json({ verification: inserted.rows[0] }, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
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
    if (request.method === 'GET') {
      const url = new URL(request.url);
      if (url.searchParams.get('scope') === 'attributes') return await listAttributeDefinitions(request);
      return await list(request);
    }
    if (!['POST','PATCH','DELETE'].includes(request.method)) return json({error:'Method not allowed.'},405,{Allow:'GET, POST, PATCH, DELETE'});
    const auth=await superAdmin(request); if(auth.response) return auth.response;
    let body; try { body=await request.json(); } catch { return json({error:'Malformed JSON.'},400); }
    if(request.method==='DELETE') return await remove(body);
    if (request.method === 'PATCH' && body?.action === 'verify-attribute') {
      return await verifyAttribute(body, auth.admin);
    }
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
 + vals.length);
  }
  const cat = url.searchParams.get('category');
  const sub = url.searchParams.get('subcategory_id');
  if (cat) { vals.push(cat); filters.push('mc.slug = $' + vals.length); }
  if (sub && uuidPattern.test(sub)) { vals.push(sub); filters.push('mp.marketplace_subcategory_id = $' + vals.length); }
  const productColumns = adminScope
    ? 'mp.*'
    : `mp.id, mp.name, mp.public_description AS description, mp.price, mp.image_url,
       mp.marketplace_category_id, mp.marketplace_subcategory_id,
       mp.is_active,
       CASE WHEN mp.is_test_data IS TRUE THEN TRUE ELSE mp.marketplace_visible END AS marketplace_visible,
       mp.sort_order, mp.is_featured, mp.is_recommended, mp.created_at, mp.updated_at`;
  const variantColumns = adminScope
    ? '*'
    : 'id, marketplace_product_id, name, price, is_active, sort_order';

  const result = await pool.query(`
    WITH sales AS (
      SELECT oi.marketplace_product_id,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled'),0)::int AS sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '7 days'),0)::int AS recent_sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '14 days' AND o.created_at < NOW()-INTERVAL '7 days'),0)::int AS previous_sales_count
      FROM public.marketplace_order_items oi
      JOIN public.marketplace_orders o ON o.id=oi.order_id
      WHERE (o.is_test_data IS NOT TRUE AND o.test_batch_id IS NULL) OR (o.is_test_data IS TRUE AND $1::boolean IS TRUE AND o.test_batch_id = $2)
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
  const publicAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, v.value, visibility.show_on_card, visibility.show_in_detail
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d
      ON d.id = v.definition_id
     AND d.scope = 'system'
     AND d.is_active IS TRUE
    JOIN public.marketplace_products mp
      ON mp.id = v.marketplace_product_id
    JOIN LATERAL (
      SELECT r.show_on_card, r.show_in_detail, r.is_variant_defining, r.validation_override
      FROM public.marketplace_attribute_rules r
      WHERE r.definition_id = d.id
        AND r.marketplace_category_id = mp.marketplace_category_id
        AND (r.marketplace_subcategory_id IS NULL
          OR r.marketplace_subcategory_id = mp.marketplace_subcategory_id)
        AND r.is_active IS TRUE
      ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
      LIMIT 1
    ) visibility ON (visibility.show_in_detail IS TRUE OR visibility.show_on_card IS TRUE)
      AND visibility.is_variant_defining IS NOT TRUE
    LEFT JOIN LATERAL (
      SELECT e.decision, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL
        AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC
      LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND (
        COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
        OR (verification.decision='verified' AND verification.value_snapshot=v.value)
      )
  `;
  const adminAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, d.validation, d.is_required, d.sort_order, d.is_active, v.value,
           verification.decision AS verification_decision,
           verification.verifier_id, verification.verifier_email,
           verification.created_at AS verification_created_at,
           verification.evidence_reference, verification.notes AS verification_notes,
           verification.value_snapshot AS verification_value_snapshot
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d ON d.id = v.definition_id
    JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
    LEFT JOIN LATERAL (
      SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
             e.evidence_reference, e.notes, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND d.scope IN ('marketplace', 'system')
      AND (
        d.scope = 'marketplace'
        OR EXISTS (
          SELECT 1 FROM public.marketplace_attribute_rules r
          WHERE r.id = (
              SELECT applicable.id
              FROM public.marketplace_attribute_rules applicable
              WHERE applicable.definition_id=d.id
                AND applicable.marketplace_category_id=mp.marketplace_category_id
                AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                AND applicable.is_active IS TRUE
              ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
              LIMIT 1
            )
            AND r.is_variant_defining IS NOT TRUE
        )
      )
  `;
  const [vr, ar, varr] = await Promise.all([
    pool.query('SELECT ' + variantColumns + ' FROM public.marketplace_product_variants WHERE marketplace_product_id=ANY($1::uuid[])' + (adminScope ? '' : ' AND is_active IS TRUE') + ' ORDER BY sort_order', [ids]),
    pool.query(adminScope ? adminAttributeSql : publicAttributeSql, [ids]),
    pool.query(
      adminScope
        ? `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, d.validation, v.value,
                  verification.decision AS verification_decision,
                  verification.verifier_id, verification.verifier_email,
                  verification.created_at AS verification_created_at,
                  verification.evidence_reference, verification.notes AS verification_notes,
                  verification.value_snapshot AS verification_value_snapshot
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
           LEFT JOIN LATERAL (
             SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                    e.evidence_reference, e.notes, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC LIMIT 1
           ) verification ON TRUE
           JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND d.scope = 'system' AND d.is_active IS TRUE
             AND EXISTS (
               SELECT 1 FROM public.marketplace_attribute_rules r
               WHERE r.id = (
                   SELECT applicable.id
                   FROM public.marketplace_attribute_rules applicable
                   WHERE applicable.definition_id=d.id
                     AND applicable.marketplace_category_id=mp.marketplace_category_id
                     AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                     AND applicable.is_active IS TRUE
                   ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 )
                 AND r.is_variant_defining IS TRUE
             )`
        : `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, v.value
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
             AND d.scope = 'system' AND d.is_active IS TRUE
           JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
           JOIN LATERAL (
             SELECT r.show_in_detail, r.validation_override
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=mp.marketplace_category_id
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=mp.marketplace_subcategory_id)
               AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
             ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
             LIMIT 1
           ) visibility ON visibility.show_in_detail IS TRUE
           LEFT JOIN LATERAL (
             SELECT e.decision, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id
               AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC
             LIMIT 1
           ) verification ON TRUE
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND (
               COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
               OR (verification.decision='verified' AND verification.value_snapshot=v.value)
             )`,
      [ids],
    )
  ]);
  const vm = new Map(), am = new Map(), vam = new Map();
  for (const v of vr.rows) { const a=vm.get(v.marketplace_product_id)||[]; a.push(v); vm.set(v.marketplace_product_id,a); }
  for (const a of ar.rows) { const b=am.get(a.marketplace_product_id)||[]; b.push(a); am.set(a.marketplace_product_id,b); }
  for (const a of varr.rows) { const b=vam.get(a.marketplace_variant_id)||[]; b.push(a); vam.set(a.marketplace_variant_id,b); }
  return json({ products: result.rows.map(p => {
    const resolvedAttributes = am.get(p.id) || [];
    return {
      ...p,
      variants: (vm.get(p.id) || []).map(variant => ({
        ...variant,
        attributes: (vam.get(variant.id) || []).map(({ marketplace_product_id, marketplace_variant_id, ...attribute }) => attribute),
      })),
      attributes: adminScope
        ? resolvedAttributes
        : resolvedAttributes.filter(attribute => attribute.show_in_detail === true),
      ...(!adminScope ? {
        cardAttributes: resolvedAttributes.filter(attribute => attribute.show_on_card === true),
      } : {}),
    };
  }) }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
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
      saved=await client.query('UPDATE public.marketplace_products SET name=$1,sku=$2,description=$3,price=$4,supplier_cost=$5,image_url=$6,marketplace_category_id=$7,marketplace_subcategory_id=$8,is_active=$9,marketplace_visible=$10,sort_order=$11,is_featured=$12,is_recommended=$13,public_description=$14,updated_at=now() WHERE id=$15 RETURNING *',params.concat([p.is_featured,p.is_recommended,p.public_description,body.id]));
      if (!saved.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Product not found.' }, 404); }
    } else saved=await client.query("INSERT INTO public.marketplace_products(name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,is_featured,is_recommended,product_source,public_description) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'platform',$14) RETURNING *",params.concat([p.is_featured,p.is_recommended,p.public_description]));
    const productId=saved.rows[0].id;
    // An omitted variants field means the caller is editing product-level
    // details only. Preserve existing variant IDs and inventory references.
    if (Array.isArray(body.variants)) {
      // Retire omitted variants only after the supplied IDs have been reconciled.
      await client.query(
        'UPDATE public.marketplace_product_variants SET is_active=FALSE, updated_at=now() WHERE marketplace_product_id=$1',
        [productId],
      );
      for (const [i,v] of p.variants.entries()) {
        const variant = v.id && uuidPattern.test(String(v.id))
          ? await client.query(
              `UPDATE public.marketplace_product_variants
               SET sku=$1,name=$2,price=$3,supplier_cost=$4,options=$5,sort_order=$6,is_active=$7,updated_at=now()
               WHERE id=$8 AND marketplace_product_id=$9 RETURNING id`,
              [v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false,v.id,productId],
            )
          : await client.query(
              `INSERT INTO public.marketplace_product_variants
                 (marketplace_product_id,sku,name,price,supplier_cost,options,sort_order,is_active)
               VALUES($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (sku) DO UPDATE SET
                 name=EXCLUDED.name, price=EXCLUDED.price, supplier_cost=EXCLUDED.supplier_cost,
                 options=EXCLUDED.options, sort_order=EXCLUDED.sort_order,
                 is_active=EXCLUDED.is_active, updated_at=now()
               WHERE marketplace_product_variants.marketplace_product_id=EXCLUDED.marketplace_product_id
               RETURNING id`,
              [productId,v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false],
            );
        if (!variant.rowCount) {
          throw Object.assign(new Error('Variant ID or SKU is invalid or belongs to another product.'), { code: '23505' });
        }
        const variantId = variant.rows[0].id;
        if (Array.isArray(v.attributes)) {
          // Replace only editable values. Verified-only values and their audit
          // snapshots remain intact until the dedicated verification workflow changes them.
          await client.query(
            `DELETE FROM public.marketplace_variant_attribute_values av
             USING public.product_attribute_definitions d
             WHERE av.definition_id=d.id AND av.marketplace_variant_id=$1
               AND NOT EXISTS (
                 SELECT 1
                 FROM LATERAL (
                   SELECT r.is_variant_defining, r.validation_override
                   FROM public.marketplace_attribute_rules r
                   WHERE r.definition_id=d.id
                     AND r.marketplace_category_id=$2
                     AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                     AND r.is_active IS TRUE
                   ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 ) applicable
                 WHERE applicable.is_variant_defining IS TRUE
                   AND COALESCE((d.validation || applicable.validation_override)->>'verifiedOnly','false') = 'true'
               )`,
            [variantId,t.category_id,t.subcategory_id],
          );
          for (const attribute of v.attributes) {
            const definition = await client.query(
              `SELECT d.id, d.data_type, d.validation, r.validation_override
               FROM public.product_attribute_definitions d
               JOIN public.marketplace_attribute_rules r
                 ON r.definition_id=d.id AND r.marketplace_category_id=$2
                AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
               WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
               ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
              [attribute.key,t.category_id,t.subcategory_id],
            );
            if (!definition.rowCount || definition.rows[0].data_type !== attribute.data_type
              || !isValidSystemAttributeValue({
                data_type: definition.rows[0].data_type,
                validation: { ...(definition.rows[0].validation || {}), ...(definition.rows[0].validation_override || {}) },
              }, attribute.value)) {
              await client.query('ROLLBACK');
              return json({ error: `Variant attribute is invalid or not allowed: ${attribute.key}.` }, 400);
            }
            await client.query(
              `INSERT INTO public.marketplace_variant_attribute_values
               (marketplace_product_id,marketplace_variant_id,definition_id,value)
               VALUES($1,$2,$3,$4)
               ON CONFLICT (marketplace_variant_id,definition_id)
               DO UPDATE SET value=EXCLUDED.value,updated_at=now()`,
              [productId,variantId,definition.rows[0].id,JSON.stringify(attribute.value)],
            );
          }
        }
      }
      const missingVariantRequired = await client.query(
        `SELECT v.id, v.sku, d.attribute_key
         FROM public.marketplace_product_variants v
         JOIN public.marketplace_attribute_rules r
           ON r.marketplace_category_id=$2
          AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
          AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_variant_attribute_values av
           ON av.marketplace_variant_id=v.id AND av.definition_id=d.id
         WHERE v.marketplace_product_id=$1 AND v.is_active IS TRUE
           AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (av.id IS NULL OR av.value IS NULL OR av.value='null'::jsonb
             OR av.value='\"\"'::jsonb
             OR (jsonb_typeof(av.value)='string' AND btrim(av.value #>> '{}')=''))`,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingVariantRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'Required variant attributes are missing: ' + missingVariantRequired.rows.map(row => row.sku + ':' + row.attribute_key).join(', ') + '.' }, 400);
      }
    }
    if (Array.isArray(body.attributes)) {
      // Replace only attributes applicable to this product's current taxonomy.
      // Values from other categories remain preserved but are never publicly resolved.
      await client.query(
        `DELETE FROM public.marketplace_product_attribute_values pav
         USING public.product_attribute_definitions d
         WHERE pav.definition_id = d.id
           AND pav.marketplace_product_id = $1
           AND d.scope = 'system'
           AND NOT EXISTS (
             SELECT 1
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=$2
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
               AND r.is_active IS TRUE
               AND r.is_variant_defining IS NOT TRUE
           )`,
        [productId, t.category_id, t.subcategory_id],
      );
    }
    for (const a of p.attributes) {
      const systemDefinition = await client.query(
        "SELECT id,data_type,validation FROM public.product_attribute_definitions WHERE attribute_key=$1 AND scope='system' AND is_active IS TRUE",
        [a.key],
      );
      let definitionId;
      if (systemDefinition.rowCount) {
        const applicableRule = await client.query(
          `SELECT validation_override, is_variant_defining
           FROM public.marketplace_attribute_rules
           WHERE definition_id = $1
             AND marketplace_category_id = $2
             AND (marketplace_subcategory_id IS NULL OR marketplace_subcategory_id = $3)
             AND is_active IS TRUE
           ORDER BY (marketplace_subcategory_id IS NOT NULL) DESC
           LIMIT 1`,
          [systemDefinition.rows[0].id, t.category_id, t.subcategory_id],
        );
        const definition = {
          ...systemDefinition.rows[0],
          validation: {
            ...(systemDefinition.rows[0].validation || {}),
            ...(applicableRule.rows[0]?.validation_override || {}),
          },
        };
        if (!applicableRule.rowCount
          || applicableRule.rows[0].is_variant_defining === true
          || systemDefinition.rows[0].data_type !== a.data_type
          || !isValidSystemAttributeValue(definition, a.value)) {
          await client.query('ROLLBACK');
          return json({ error: `Attribute value is invalid or not allowed for this category: ${a.key}.` }, 400);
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
        await client.query('ROLLBACK');
        return json({ error: `Unknown or inactive marketplace attribute: ${a.key}.` }, 400);
      }
      await client.query(
        'INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) VALUES($1,$2,$3) ON CONFLICT(marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',
        [productId,definitionId,JSON.stringify(a.value)],
      );
    }
    {
      const missingRequired = await client.query(
        `SELECT d.attribute_key
         FROM public.marketplace_attribute_rules r
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_product_attribute_values v
           ON v.definition_id=d.id AND v.marketplace_product_id=$1
         WHERE r.marketplace_category_id=$2
           AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
           AND r.is_active IS TRUE AND r.is_variant_defining IS NOT TRUE AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (v.id IS NULL OR v.value IS NULL OR v.value='null'::jsonb OR v.value='""'::jsonb OR (jsonb_typeof(v.value)='string' AND btrim(v.value #>> '{}')=''))
         ORDER BY r.sort_order
        `,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: `Required product attributes are missing: ${missingRequired.rows.map((row) => row.attribute_key).join(', ')}.` }, 400);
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
    const [variantRows, attributeRows, variantAttributeRows] = await Promise.all([
      client.query(
        'SELECT id, marketplace_product_id, sku, name, price, supplier_cost, options, is_active, sort_order FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 ORDER BY sort_order',
        [productId],
      ),
      client.query(
        `SELECT d.attribute_key, d.label, d.data_type, d.unit, d.validation,
                d.is_required, d.sort_order, d.is_active, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_product_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id IS NULL
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         WHERE v.marketplace_product_id=$1 AND (
           d.scope='marketplace'
           OR EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=$2
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=$3)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS NOT TRUE
           )
         )`,
        [productId,t.category_id,t.subcategory_id],
      ),
      client.query(
        `SELECT v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit,
                d.validation, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_variant_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id=v.marketplace_variant_id
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
         WHERE v.marketplace_product_id=$1 AND d.scope='system'
           AND EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=mp.marketplace_category_id
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS TRUE
           )`,
        [productId],
      ),
    ]);
    await client.query('COMMIT');
    return json({
      product: {
        ...hydrated.rows[0],
        variants: variantRows.rows.map(variant => ({ ...variant, attributes: variantAttributeRows.rows.filter(attribute => attribute.marketplace_variant_id === variant.id).map(({ marketplace_variant_id, ...attribute }) => attribute) })),
        attributes: attributeRows.rows,
      },
    }, update ? 200 : 201);
  } catch(e) { await client.query('ROLLBACK').catch(()=>{}); if(e?.code==='23505') return json({ error:'Product or variant SKU is already in use.' },409); throw e; } finally { client.release(); }
}

async function verifyAttribute(body, admin) {
  const productId = String(body?.product_id || '');
  const variantId = body?.variant_id == null ? null : String(body.variant_id);
  const attributeKey = String(body?.attribute_key || '');
  const decision = body?.decision;
  const evidenceReference = typeof body?.evidence_reference === 'string' ? body.evidence_reference.trim() : '';
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

  if (!uuidPattern.test(productId) || (variantId && !uuidPattern.test(variantId))
    || !/^[a-z][a-z0-9_]{0,79}$/.test(attributeKey)
    || !['verified', 'rejected'].includes(decision)
    || evidenceReference.length < 3 || evidenceReference.length > 2048
    || notes.length > 2000) {
    return json({ error: 'A valid product, attribute, decision and evidence reference are required.' }, 400, {
      'Cache-Control': 'private, no-store',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const product = await client.query(
      'SELECT marketplace_category_id, marketplace_subcategory_id FROM public.marketplace_products WHERE id=$1 FOR UPDATE',
      [productId],
    );
    if (!product.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Product not found.' }, 404, { 'Cache-Control': 'private, no-store' });
    }
    const taxonomy = product.rows[0];
    const definition = await client.query(
      `SELECT d.id, d.validation, r.validation_override, r.is_variant_defining
       FROM public.product_attribute_definitions d
       JOIN public.marketplace_attribute_rules r
         ON r.definition_id=d.id AND r.marketplace_category_id=$2
        AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
        AND r.is_active IS TRUE
       WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
       ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
      [attributeKey, taxonomy.marketplace_category_id, taxonomy.marketplace_subcategory_id],
    );
    if (!definition.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'This attribute is not applicable to the product taxonomy.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const rule = definition.rows[0];
    const validation = { ...(rule.validation || {}), ...(rule.validation_override || {}) };
    if (validation.verifiedOnly !== true) {
      await client.query('ROLLBACK');
      return json({ error: 'Only attributes marked as requiring independent verification can be verified here.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    let valueResult;
    if (variantId) {
      if (rule.is_variant_defining !== true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute belongs to the parent product, not a variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_variant_attribute_values WHERE marketplace_product_id=$1 AND marketplace_variant_id=$2 AND definition_id=$3',
        [productId, variantId, rule.id],
      );
    } else {
      if (rule.is_variant_defining === true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute must be verified against a specific variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_product_attribute_values WHERE marketplace_product_id=$1 AND definition_id=$2',
        [productId, rule.id],
      );
    }
    if (!valueResult.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Enter an attribute value before recording its verification.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const verifierId = uuidPattern.test(String(admin?.id || '')) ? admin.id : null;
    const verifierEmail = typeof admin?.email === 'string' ? admin.email : null;
    const inserted = await client.query(
      `INSERT INTO public.marketplace_attribute_verification_events
       (marketplace_product_id, marketplace_variant_id, definition_id, owner_scope,
        value_snapshot, decision, verifier_id, verifier_email, evidence_reference, notes)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING decision, verifier_id, verifier_email, created_at,
                 evidence_reference, value_snapshot`,
      [productId, variantId, rule.id, variantId ? 'variant' : 'product',
        JSON.stringify(valueResult.rows[0].value), decision, verifierId, verifierEmail,
        evidenceReference, notes || null],
    );
    await client.query('COMMIT');
    return json({ verification: inserted.rows[0] }, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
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
    if (request.method === 'GET') {
      const url = new URL(request.url);
      if (url.searchParams.get('scope') === 'attributes') return await listAttributeDefinitions(request);
      return await list(request);
    }
    if (!['POST','PATCH','DELETE'].includes(request.method)) return json({error:'Method not allowed.'},405,{Allow:'GET, POST, PATCH, DELETE'});
    const auth=await superAdmin(request); if(auth.response) return auth.response;
    let body; try { body=await request.json(); } catch { return json({error:'Malformed JSON.'},400); }
    if(request.method==='DELETE') return await remove(body);
    if (request.method === 'PATCH' && body?.action === 'verify-attribute') {
      return await verifyAttribute(body, auth.admin);
    }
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
 + vals.length);
  }
  const cat = url.searchParams.get('category') || '';
  const sub = url.searchParams.get('subcategory_id') || '';
  if (cat) { vals.push(cat); filters.push('mc.slug = 
  const productColumns = adminScope
    ? 'mp.*'
    : `mp.id, mp.name, mp.public_description AS description, mp.price, mp.image_url,
       mp.marketplace_category_id, mp.marketplace_subcategory_id,
       mp.is_active,
       CASE WHEN mp.is_test_data IS TRUE THEN TRUE ELSE mp.marketplace_visible END AS marketplace_visible,
       mp.sort_order, mp.is_featured, mp.is_recommended, mp.created_at, mp.updated_at`;
  const variantColumns = adminScope
    ? '*'
    : 'id, marketplace_product_id, name, price, is_active, sort_order';

  const result = await pool.query(`
    WITH sales AS (
      SELECT oi.marketplace_product_id,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled'),0)::int AS sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '7 days'),0)::int AS recent_sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '14 days' AND o.created_at < NOW()-INTERVAL '7 days'),0)::int AS previous_sales_count
      FROM public.marketplace_order_items oi
      JOIN public.marketplace_orders o ON o.id=oi.order_id
      WHERE (o.is_test_data IS NOT TRUE AND o.test_batch_id IS NULL) OR (o.is_test_data IS TRUE AND $1::boolean IS TRUE AND o.test_batch_id = $2)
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
  const publicAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, v.value, visibility.show_on_card, visibility.show_in_detail
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d
      ON d.id = v.definition_id
     AND d.scope = 'system'
     AND d.is_active IS TRUE
    JOIN public.marketplace_products mp
      ON mp.id = v.marketplace_product_id
    JOIN LATERAL (
      SELECT r.show_on_card, r.show_in_detail, r.is_variant_defining, r.validation_override
      FROM public.marketplace_attribute_rules r
      WHERE r.definition_id = d.id
        AND r.marketplace_category_id = mp.marketplace_category_id
        AND (r.marketplace_subcategory_id IS NULL
          OR r.marketplace_subcategory_id = mp.marketplace_subcategory_id)
        AND r.is_active IS TRUE
      ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
      LIMIT 1
    ) visibility ON (visibility.show_in_detail IS TRUE OR visibility.show_on_card IS TRUE)
      AND visibility.is_variant_defining IS NOT TRUE
    LEFT JOIN LATERAL (
      SELECT e.decision, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL
        AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC
      LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND (
        COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
        OR (verification.decision='verified' AND verification.value_snapshot=v.value)
      )
  `;
  const adminAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, d.validation, d.is_required, d.sort_order, d.is_active, v.value,
           verification.decision AS verification_decision,
           verification.verifier_id, verification.verifier_email,
           verification.created_at AS verification_created_at,
           verification.evidence_reference, verification.notes AS verification_notes,
           verification.value_snapshot AS verification_value_snapshot
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d ON d.id = v.definition_id
    JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
    LEFT JOIN LATERAL (
      SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
             e.evidence_reference, e.notes, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND d.scope IN ('marketplace', 'system')
      AND (
        d.scope = 'marketplace'
        OR EXISTS (
          SELECT 1 FROM public.marketplace_attribute_rules r
          WHERE r.id = (
              SELECT applicable.id
              FROM public.marketplace_attribute_rules applicable
              WHERE applicable.definition_id=d.id
                AND applicable.marketplace_category_id=mp.marketplace_category_id
                AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                AND applicable.is_active IS TRUE
              ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
              LIMIT 1
            )
            AND r.is_variant_defining IS NOT TRUE
        )
      )
  `;
  const [vr, ar, varr] = await Promise.all([
    pool.query('SELECT ' + variantColumns + ' FROM public.marketplace_product_variants WHERE marketplace_product_id=ANY($1::uuid[])' + (adminScope ? '' : ' AND is_active IS TRUE') + ' ORDER BY sort_order', [ids]),
    pool.query(adminScope ? adminAttributeSql : publicAttributeSql, [ids]),
    pool.query(
      adminScope
        ? `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, d.validation, v.value,
                  verification.decision AS verification_decision,
                  verification.verifier_id, verification.verifier_email,
                  verification.created_at AS verification_created_at,
                  verification.evidence_reference, verification.notes AS verification_notes,
                  verification.value_snapshot AS verification_value_snapshot
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
           LEFT JOIN LATERAL (
             SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                    e.evidence_reference, e.notes, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC LIMIT 1
           ) verification ON TRUE
           JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND d.scope = 'system' AND d.is_active IS TRUE
             AND EXISTS (
               SELECT 1 FROM public.marketplace_attribute_rules r
               WHERE r.id = (
                   SELECT applicable.id
                   FROM public.marketplace_attribute_rules applicable
                   WHERE applicable.definition_id=d.id
                     AND applicable.marketplace_category_id=mp.marketplace_category_id
                     AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                     AND applicable.is_active IS TRUE
                   ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 )
                 AND r.is_variant_defining IS TRUE
             )`
        : `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, v.value
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
             AND d.scope = 'system' AND d.is_active IS TRUE
           JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
           JOIN LATERAL (
             SELECT r.show_in_detail, r.validation_override
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=mp.marketplace_category_id
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=mp.marketplace_subcategory_id)
               AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
             ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
             LIMIT 1
           ) visibility ON visibility.show_in_detail IS TRUE
           LEFT JOIN LATERAL (
             SELECT e.decision, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id
               AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC
             LIMIT 1
           ) verification ON TRUE
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND (
               COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
               OR (verification.decision='verified' AND verification.value_snapshot=v.value)
             )`,
      [ids],
    )
  ]);
  const vm = new Map(), am = new Map(), vam = new Map();
  for (const v of vr.rows) { const a=vm.get(v.marketplace_product_id)||[]; a.push(v); vm.set(v.marketplace_product_id,a); }
  for (const a of ar.rows) { const b=am.get(a.marketplace_product_id)||[]; b.push(a); am.set(a.marketplace_product_id,b); }
  for (const a of varr.rows) { const b=vam.get(a.marketplace_variant_id)||[]; b.push(a); vam.set(a.marketplace_variant_id,b); }
  return json({ products: result.rows.map(p => {
    const resolvedAttributes = am.get(p.id) || [];
    return {
      ...p,
      variants: (vm.get(p.id) || []).map(variant => ({
        ...variant,
        attributes: (vam.get(variant.id) || []).map(({ marketplace_product_id, marketplace_variant_id, ...attribute }) => attribute),
      })),
      attributes: adminScope
        ? resolvedAttributes
        : resolvedAttributes.filter(attribute => attribute.show_in_detail === true),
      ...(!adminScope ? {
        cardAttributes: resolvedAttributes.filter(attribute => attribute.show_on_card === true),
      } : {}),
    };
  }) }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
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
      saved=await client.query('UPDATE public.marketplace_products SET name=$1,sku=$2,description=$3,price=$4,supplier_cost=$5,image_url=$6,marketplace_category_id=$7,marketplace_subcategory_id=$8,is_active=$9,marketplace_visible=$10,sort_order=$11,is_featured=$12,is_recommended=$13,public_description=$14,updated_at=now() WHERE id=$15 RETURNING *',params.concat([p.is_featured,p.is_recommended,p.public_description,body.id]));
      if (!saved.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Product not found.' }, 404); }
    } else saved=await client.query("INSERT INTO public.marketplace_products(name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,is_featured,is_recommended,product_source,public_description) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'platform',$14) RETURNING *",params.concat([p.is_featured,p.is_recommended,p.public_description]));
    const productId=saved.rows[0].id;
    // An omitted variants field means the caller is editing product-level
    // details only. Preserve existing variant IDs and inventory references.
    if (Array.isArray(body.variants)) {
      // Retire omitted variants only after the supplied IDs have been reconciled.
      await client.query(
        'UPDATE public.marketplace_product_variants SET is_active=FALSE, updated_at=now() WHERE marketplace_product_id=$1',
        [productId],
      );
      for (const [i,v] of p.variants.entries()) {
        const variant = v.id && uuidPattern.test(String(v.id))
          ? await client.query(
              `UPDATE public.marketplace_product_variants
               SET sku=$1,name=$2,price=$3,supplier_cost=$4,options=$5,sort_order=$6,is_active=$7,updated_at=now()
               WHERE id=$8 AND marketplace_product_id=$9 RETURNING id`,
              [v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false,v.id,productId],
            )
          : await client.query(
              `INSERT INTO public.marketplace_product_variants
                 (marketplace_product_id,sku,name,price,supplier_cost,options,sort_order,is_active)
               VALUES($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (sku) DO UPDATE SET
                 name=EXCLUDED.name, price=EXCLUDED.price, supplier_cost=EXCLUDED.supplier_cost,
                 options=EXCLUDED.options, sort_order=EXCLUDED.sort_order,
                 is_active=EXCLUDED.is_active, updated_at=now()
               WHERE marketplace_product_variants.marketplace_product_id=EXCLUDED.marketplace_product_id
               RETURNING id`,
              [productId,v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false],
            );
        if (!variant.rowCount) {
          throw Object.assign(new Error('Variant ID or SKU is invalid or belongs to another product.'), { code: '23505' });
        }
        const variantId = variant.rows[0].id;
        if (Array.isArray(v.attributes)) {
          // Replace only editable values. Verified-only values and their audit
          // snapshots remain intact until the dedicated verification workflow changes them.
          await client.query(
            `DELETE FROM public.marketplace_variant_attribute_values av
             USING public.product_attribute_definitions d
             WHERE av.definition_id=d.id AND av.marketplace_variant_id=$1
               AND NOT EXISTS (
                 SELECT 1
                 FROM LATERAL (
                   SELECT r.is_variant_defining, r.validation_override
                   FROM public.marketplace_attribute_rules r
                   WHERE r.definition_id=d.id
                     AND r.marketplace_category_id=$2
                     AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                     AND r.is_active IS TRUE
                   ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 ) applicable
                 WHERE applicable.is_variant_defining IS TRUE
                   AND COALESCE((d.validation || applicable.validation_override)->>'verifiedOnly','false') = 'true'
               )`,
            [variantId,t.category_id,t.subcategory_id],
          );
          for (const attribute of v.attributes) {
            const definition = await client.query(
              `SELECT d.id, d.data_type, d.validation, r.validation_override
               FROM public.product_attribute_definitions d
               JOIN public.marketplace_attribute_rules r
                 ON r.definition_id=d.id AND r.marketplace_category_id=$2
                AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
               WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
               ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
              [attribute.key,t.category_id,t.subcategory_id],
            );
            if (!definition.rowCount || definition.rows[0].data_type !== attribute.data_type
              || !isValidSystemAttributeValue({
                data_type: definition.rows[0].data_type,
                validation: { ...(definition.rows[0].validation || {}), ...(definition.rows[0].validation_override || {}) },
              }, attribute.value)) {
              await client.query('ROLLBACK');
              return json({ error: `Variant attribute is invalid or not allowed: ${attribute.key}.` }, 400);
            }
            await client.query(
              `INSERT INTO public.marketplace_variant_attribute_values
               (marketplace_product_id,marketplace_variant_id,definition_id,value)
               VALUES($1,$2,$3,$4)
               ON CONFLICT (marketplace_variant_id,definition_id)
               DO UPDATE SET value=EXCLUDED.value,updated_at=now()`,
              [productId,variantId,definition.rows[0].id,JSON.stringify(attribute.value)],
            );
          }
        }
      }
      const missingVariantRequired = await client.query(
        `SELECT v.id, v.sku, d.attribute_key
         FROM public.marketplace_product_variants v
         JOIN public.marketplace_attribute_rules r
           ON r.marketplace_category_id=$2
          AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
          AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_variant_attribute_values av
           ON av.marketplace_variant_id=v.id AND av.definition_id=d.id
         WHERE v.marketplace_product_id=$1 AND v.is_active IS TRUE
           AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (av.id IS NULL OR av.value IS NULL OR av.value='null'::jsonb
             OR av.value='\"\"'::jsonb
             OR (jsonb_typeof(av.value)='string' AND btrim(av.value #>> '{}')=''))`,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingVariantRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'Required variant attributes are missing: ' + missingVariantRequired.rows.map(row => row.sku + ':' + row.attribute_key).join(', ') + '.' }, 400);
      }
    }
    if (Array.isArray(body.attributes)) {
      // Replace only attributes applicable to this product's current taxonomy.
      // Values from other categories remain preserved but are never publicly resolved.
      await client.query(
        `DELETE FROM public.marketplace_product_attribute_values pav
         USING public.product_attribute_definitions d
         WHERE pav.definition_id = d.id
           AND pav.marketplace_product_id = $1
           AND d.scope = 'system'
           AND NOT EXISTS (
             SELECT 1
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=$2
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
               AND r.is_active IS TRUE
               AND r.is_variant_defining IS NOT TRUE
           )`,
        [productId, t.category_id, t.subcategory_id],
      );
    }
    for (const a of p.attributes) {
      const systemDefinition = await client.query(
        "SELECT id,data_type,validation FROM public.product_attribute_definitions WHERE attribute_key=$1 AND scope='system' AND is_active IS TRUE",
        [a.key],
      );
      let definitionId;
      if (systemDefinition.rowCount) {
        const applicableRule = await client.query(
          `SELECT validation_override, is_variant_defining
           FROM public.marketplace_attribute_rules
           WHERE definition_id = $1
             AND marketplace_category_id = $2
             AND (marketplace_subcategory_id IS NULL OR marketplace_subcategory_id = $3)
             AND is_active IS TRUE
           ORDER BY (marketplace_subcategory_id IS NOT NULL) DESC
           LIMIT 1`,
          [systemDefinition.rows[0].id, t.category_id, t.subcategory_id],
        );
        const definition = {
          ...systemDefinition.rows[0],
          validation: {
            ...(systemDefinition.rows[0].validation || {}),
            ...(applicableRule.rows[0]?.validation_override || {}),
          },
        };
        if (!applicableRule.rowCount
          || applicableRule.rows[0].is_variant_defining === true
          || systemDefinition.rows[0].data_type !== a.data_type
          || !isValidSystemAttributeValue(definition, a.value)) {
          await client.query('ROLLBACK');
          return json({ error: `Attribute value is invalid or not allowed for this category: ${a.key}.` }, 400);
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
        await client.query('ROLLBACK');
        return json({ error: `Unknown or inactive marketplace attribute: ${a.key}.` }, 400);
      }
      await client.query(
        'INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) VALUES($1,$2,$3) ON CONFLICT(marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',
        [productId,definitionId,JSON.stringify(a.value)],
      );
    }
    {
      const missingRequired = await client.query(
        `SELECT d.attribute_key
         FROM public.marketplace_attribute_rules r
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_product_attribute_values v
           ON v.definition_id=d.id AND v.marketplace_product_id=$1
         WHERE r.marketplace_category_id=$2
           AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
           AND r.is_active IS TRUE AND r.is_variant_defining IS NOT TRUE AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (v.id IS NULL OR v.value IS NULL OR v.value='null'::jsonb OR v.value='""'::jsonb OR (jsonb_typeof(v.value)='string' AND btrim(v.value #>> '{}')=''))
         ORDER BY r.sort_order
        `,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: `Required product attributes are missing: ${missingRequired.rows.map((row) => row.attribute_key).join(', ')}.` }, 400);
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
    const [variantRows, attributeRows, variantAttributeRows] = await Promise.all([
      client.query(
        'SELECT id, marketplace_product_id, sku, name, price, supplier_cost, options, is_active, sort_order FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 ORDER BY sort_order',
        [productId],
      ),
      client.query(
        `SELECT d.attribute_key, d.label, d.data_type, d.unit, d.validation,
                d.is_required, d.sort_order, d.is_active, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_product_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id IS NULL
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         WHERE v.marketplace_product_id=$1 AND (
           d.scope='marketplace'
           OR EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=$2
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=$3)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS NOT TRUE
           )
         )`,
        [productId,t.category_id,t.subcategory_id],
      ),
      client.query(
        `SELECT v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit,
                d.validation, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_variant_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id=v.marketplace_variant_id
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
         WHERE v.marketplace_product_id=$1 AND d.scope='system'
           AND EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=mp.marketplace_category_id
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS TRUE
           )`,
        [productId],
      ),
    ]);
    await client.query('COMMIT');
    return json({
      product: {
        ...hydrated.rows[0],
        variants: variantRows.rows.map(variant => ({ ...variant, attributes: variantAttributeRows.rows.filter(attribute => attribute.marketplace_variant_id === variant.id).map(({ marketplace_variant_id, ...attribute }) => attribute) })),
        attributes: attributeRows.rows,
      },
    }, update ? 200 : 201);
  } catch(e) { await client.query('ROLLBACK').catch(()=>{}); if(e?.code==='23505') return json({ error:'Product or variant SKU is already in use.' },409); throw e; } finally { client.release(); }
}

async function verifyAttribute(body, admin) {
  const productId = String(body?.product_id || '');
  const variantId = body?.variant_id == null ? null : String(body.variant_id);
  const attributeKey = String(body?.attribute_key || '');
  const decision = body?.decision;
  const evidenceReference = typeof body?.evidence_reference === 'string' ? body.evidence_reference.trim() : '';
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

  if (!uuidPattern.test(productId) || (variantId && !uuidPattern.test(variantId))
    || !/^[a-z][a-z0-9_]{0,79}$/.test(attributeKey)
    || !['verified', 'rejected'].includes(decision)
    || evidenceReference.length < 3 || evidenceReference.length > 2048
    || notes.length > 2000) {
    return json({ error: 'A valid product, attribute, decision and evidence reference are required.' }, 400, {
      'Cache-Control': 'private, no-store',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const product = await client.query(
      'SELECT marketplace_category_id, marketplace_subcategory_id FROM public.marketplace_products WHERE id=$1 FOR UPDATE',
      [productId],
    );
    if (!product.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Product not found.' }, 404, { 'Cache-Control': 'private, no-store' });
    }
    const taxonomy = product.rows[0];
    const definition = await client.query(
      `SELECT d.id, d.validation, r.validation_override, r.is_variant_defining
       FROM public.product_attribute_definitions d
       JOIN public.marketplace_attribute_rules r
         ON r.definition_id=d.id AND r.marketplace_category_id=$2
        AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
        AND r.is_active IS TRUE
       WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
       ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
      [attributeKey, taxonomy.marketplace_category_id, taxonomy.marketplace_subcategory_id],
    );
    if (!definition.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'This attribute is not applicable to the product taxonomy.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const rule = definition.rows[0];
    const validation = { ...(rule.validation || {}), ...(rule.validation_override || {}) };
    if (validation.verifiedOnly !== true) {
      await client.query('ROLLBACK');
      return json({ error: 'Only attributes marked as requiring independent verification can be verified here.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    let valueResult;
    if (variantId) {
      if (rule.is_variant_defining !== true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute belongs to the parent product, not a variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_variant_attribute_values WHERE marketplace_product_id=$1 AND marketplace_variant_id=$2 AND definition_id=$3',
        [productId, variantId, rule.id],
      );
    } else {
      if (rule.is_variant_defining === true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute must be verified against a specific variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_product_attribute_values WHERE marketplace_product_id=$1 AND definition_id=$2',
        [productId, rule.id],
      );
    }
    if (!valueResult.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Enter an attribute value before recording its verification.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const verifierId = uuidPattern.test(String(admin?.id || '')) ? admin.id : null;
    const verifierEmail = typeof admin?.email === 'string' ? admin.email : null;
    const inserted = await client.query(
      `INSERT INTO public.marketplace_attribute_verification_events
       (marketplace_product_id, marketplace_variant_id, definition_id, owner_scope,
        value_snapshot, decision, verifier_id, verifier_email, evidence_reference, notes)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING decision, verifier_id, verifier_email, created_at,
                 evidence_reference, value_snapshot`,
      [productId, variantId, rule.id, variantId ? 'variant' : 'product',
        JSON.stringify(valueResult.rows[0].value), decision, verifierId, verifierEmail,
        evidenceReference, notes || null],
    );
    await client.query('COMMIT');
    return json({ verification: inserted.rows[0] }, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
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
    if (request.method === 'GET') {
      const url = new URL(request.url);
      if (url.searchParams.get('scope') === 'attributes') return await listAttributeDefinitions(request);
      return await list(request);
    }
    if (!['POST','PATCH','DELETE'].includes(request.method)) return json({error:'Method not allowed.'},405,{Allow:'GET, POST, PATCH, DELETE'});
    const auth=await superAdmin(request); if(auth.response) return auth.response;
    let body; try { body=await request.json(); } catch { return json({error:'Malformed JSON.'},400); }
    if(request.method==='DELETE') return await remove(body);
    if (request.method === 'PATCH' && body?.action === 'verify-attribute') {
      return await verifyAttribute(body, auth.admin);
    }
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
 + vals.length);
  }
  const cat = url.searchParams.get('category');
  const sub = url.searchParams.get('subcategory_id');
  if (cat) { vals.push(cat); filters.push('mc.slug = $' + vals.length); }
  if (sub && uuidPattern.test(sub)) { vals.push(sub); filters.push('mp.marketplace_subcategory_id = $' + vals.length); }
  const productColumns = adminScope
    ? 'mp.*'
    : `mp.id, mp.name, mp.public_description AS description, mp.price, mp.image_url,
       mp.marketplace_category_id, mp.marketplace_subcategory_id,
       mp.is_active,
       CASE WHEN mp.is_test_data IS TRUE THEN TRUE ELSE mp.marketplace_visible END AS marketplace_visible,
       mp.sort_order, mp.is_featured, mp.is_recommended, mp.created_at, mp.updated_at`;
  const variantColumns = adminScope
    ? '*'
    : 'id, marketplace_product_id, name, price, is_active, sort_order';

  const result = await pool.query(`
    WITH sales AS (
      SELECT oi.marketplace_product_id,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled'),0)::int AS sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '7 days'),0)::int AS recent_sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '14 days' AND o.created_at < NOW()-INTERVAL '7 days'),0)::int AS previous_sales_count
      FROM public.marketplace_order_items oi
      JOIN public.marketplace_orders o ON o.id=oi.order_id
      WHERE (o.is_test_data IS NOT TRUE AND o.test_batch_id IS NULL) OR (o.is_test_data IS TRUE AND $1::boolean IS TRUE AND o.test_batch_id = $2)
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
  const publicAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, v.value, visibility.show_on_card, visibility.show_in_detail
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d
      ON d.id = v.definition_id
     AND d.scope = 'system'
     AND d.is_active IS TRUE
    JOIN public.marketplace_products mp
      ON mp.id = v.marketplace_product_id
    JOIN LATERAL (
      SELECT r.show_on_card, r.show_in_detail, r.is_variant_defining, r.validation_override
      FROM public.marketplace_attribute_rules r
      WHERE r.definition_id = d.id
        AND r.marketplace_category_id = mp.marketplace_category_id
        AND (r.marketplace_subcategory_id IS NULL
          OR r.marketplace_subcategory_id = mp.marketplace_subcategory_id)
        AND r.is_active IS TRUE
      ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
      LIMIT 1
    ) visibility ON (visibility.show_in_detail IS TRUE OR visibility.show_on_card IS TRUE)
      AND visibility.is_variant_defining IS NOT TRUE
    LEFT JOIN LATERAL (
      SELECT e.decision, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL
        AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC
      LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND (
        COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
        OR (verification.decision='verified' AND verification.value_snapshot=v.value)
      )
  `;
  const adminAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, d.validation, d.is_required, d.sort_order, d.is_active, v.value,
           verification.decision AS verification_decision,
           verification.verifier_id, verification.verifier_email,
           verification.created_at AS verification_created_at,
           verification.evidence_reference, verification.notes AS verification_notes,
           verification.value_snapshot AS verification_value_snapshot
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d ON d.id = v.definition_id
    JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
    LEFT JOIN LATERAL (
      SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
             e.evidence_reference, e.notes, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND d.scope IN ('marketplace', 'system')
      AND (
        d.scope = 'marketplace'
        OR EXISTS (
          SELECT 1 FROM public.marketplace_attribute_rules r
          WHERE r.id = (
              SELECT applicable.id
              FROM public.marketplace_attribute_rules applicable
              WHERE applicable.definition_id=d.id
                AND applicable.marketplace_category_id=mp.marketplace_category_id
                AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                AND applicable.is_active IS TRUE
              ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
              LIMIT 1
            )
            AND r.is_variant_defining IS NOT TRUE
        )
      )
  `;
  const [vr, ar, varr] = await Promise.all([
    pool.query('SELECT ' + variantColumns + ' FROM public.marketplace_product_variants WHERE marketplace_product_id=ANY($1::uuid[])' + (adminScope ? '' : ' AND is_active IS TRUE') + ' ORDER BY sort_order', [ids]),
    pool.query(adminScope ? adminAttributeSql : publicAttributeSql, [ids]),
    pool.query(
      adminScope
        ? `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, d.validation, v.value,
                  verification.decision AS verification_decision,
                  verification.verifier_id, verification.verifier_email,
                  verification.created_at AS verification_created_at,
                  verification.evidence_reference, verification.notes AS verification_notes,
                  verification.value_snapshot AS verification_value_snapshot
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
           LEFT JOIN LATERAL (
             SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                    e.evidence_reference, e.notes, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC LIMIT 1
           ) verification ON TRUE
           JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND d.scope = 'system' AND d.is_active IS TRUE
             AND EXISTS (
               SELECT 1 FROM public.marketplace_attribute_rules r
               WHERE r.id = (
                   SELECT applicable.id
                   FROM public.marketplace_attribute_rules applicable
                   WHERE applicable.definition_id=d.id
                     AND applicable.marketplace_category_id=mp.marketplace_category_id
                     AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                     AND applicable.is_active IS TRUE
                   ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 )
                 AND r.is_variant_defining IS TRUE
             )`
        : `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, v.value
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
             AND d.scope = 'system' AND d.is_active IS TRUE
           JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
           JOIN LATERAL (
             SELECT r.show_in_detail, r.validation_override
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=mp.marketplace_category_id
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=mp.marketplace_subcategory_id)
               AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
             ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
             LIMIT 1
           ) visibility ON visibility.show_in_detail IS TRUE
           LEFT JOIN LATERAL (
             SELECT e.decision, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id
               AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC
             LIMIT 1
           ) verification ON TRUE
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND (
               COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
               OR (verification.decision='verified' AND verification.value_snapshot=v.value)
             )`,
      [ids],
    )
  ]);
  const vm = new Map(), am = new Map(), vam = new Map();
  for (const v of vr.rows) { const a=vm.get(v.marketplace_product_id)||[]; a.push(v); vm.set(v.marketplace_product_id,a); }
  for (const a of ar.rows) { const b=am.get(a.marketplace_product_id)||[]; b.push(a); am.set(a.marketplace_product_id,b); }
  for (const a of varr.rows) { const b=vam.get(a.marketplace_variant_id)||[]; b.push(a); vam.set(a.marketplace_variant_id,b); }
  return json({ products: result.rows.map(p => {
    const resolvedAttributes = am.get(p.id) || [];
    return {
      ...p,
      variants: (vm.get(p.id) || []).map(variant => ({
        ...variant,
        attributes: (vam.get(variant.id) || []).map(({ marketplace_product_id, marketplace_variant_id, ...attribute }) => attribute),
      })),
      attributes: adminScope
        ? resolvedAttributes
        : resolvedAttributes.filter(attribute => attribute.show_in_detail === true),
      ...(!adminScope ? {
        cardAttributes: resolvedAttributes.filter(attribute => attribute.show_on_card === true),
      } : {}),
    };
  }) }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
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
      saved=await client.query('UPDATE public.marketplace_products SET name=$1,sku=$2,description=$3,price=$4,supplier_cost=$5,image_url=$6,marketplace_category_id=$7,marketplace_subcategory_id=$8,is_active=$9,marketplace_visible=$10,sort_order=$11,is_featured=$12,is_recommended=$13,public_description=$14,updated_at=now() WHERE id=$15 RETURNING *',params.concat([p.is_featured,p.is_recommended,p.public_description,body.id]));
      if (!saved.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Product not found.' }, 404); }
    } else saved=await client.query("INSERT INTO public.marketplace_products(name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,is_featured,is_recommended,product_source,public_description) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'platform',$14) RETURNING *",params.concat([p.is_featured,p.is_recommended,p.public_description]));
    const productId=saved.rows[0].id;
    // An omitted variants field means the caller is editing product-level
    // details only. Preserve existing variant IDs and inventory references.
    if (Array.isArray(body.variants)) {
      // Retire omitted variants only after the supplied IDs have been reconciled.
      await client.query(
        'UPDATE public.marketplace_product_variants SET is_active=FALSE, updated_at=now() WHERE marketplace_product_id=$1',
        [productId],
      );
      for (const [i,v] of p.variants.entries()) {
        const variant = v.id && uuidPattern.test(String(v.id))
          ? await client.query(
              `UPDATE public.marketplace_product_variants
               SET sku=$1,name=$2,price=$3,supplier_cost=$4,options=$5,sort_order=$6,is_active=$7,updated_at=now()
               WHERE id=$8 AND marketplace_product_id=$9 RETURNING id`,
              [v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false,v.id,productId],
            )
          : await client.query(
              `INSERT INTO public.marketplace_product_variants
                 (marketplace_product_id,sku,name,price,supplier_cost,options,sort_order,is_active)
               VALUES($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (sku) DO UPDATE SET
                 name=EXCLUDED.name, price=EXCLUDED.price, supplier_cost=EXCLUDED.supplier_cost,
                 options=EXCLUDED.options, sort_order=EXCLUDED.sort_order,
                 is_active=EXCLUDED.is_active, updated_at=now()
               WHERE marketplace_product_variants.marketplace_product_id=EXCLUDED.marketplace_product_id
               RETURNING id`,
              [productId,v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false],
            );
        if (!variant.rowCount) {
          throw Object.assign(new Error('Variant ID or SKU is invalid or belongs to another product.'), { code: '23505' });
        }
        const variantId = variant.rows[0].id;
        if (Array.isArray(v.attributes)) {
          // Replace only editable values. Verified-only values and their audit
          // snapshots remain intact until the dedicated verification workflow changes them.
          await client.query(
            `DELETE FROM public.marketplace_variant_attribute_values av
             USING public.product_attribute_definitions d
             WHERE av.definition_id=d.id AND av.marketplace_variant_id=$1
               AND NOT EXISTS (
                 SELECT 1
                 FROM LATERAL (
                   SELECT r.is_variant_defining, r.validation_override
                   FROM public.marketplace_attribute_rules r
                   WHERE r.definition_id=d.id
                     AND r.marketplace_category_id=$2
                     AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                     AND r.is_active IS TRUE
                   ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 ) applicable
                 WHERE applicable.is_variant_defining IS TRUE
                   AND COALESCE((d.validation || applicable.validation_override)->>'verifiedOnly','false') = 'true'
               )`,
            [variantId,t.category_id,t.subcategory_id],
          );
          for (const attribute of v.attributes) {
            const definition = await client.query(
              `SELECT d.id, d.data_type, d.validation, r.validation_override
               FROM public.product_attribute_definitions d
               JOIN public.marketplace_attribute_rules r
                 ON r.definition_id=d.id AND r.marketplace_category_id=$2
                AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
               WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
               ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
              [attribute.key,t.category_id,t.subcategory_id],
            );
            if (!definition.rowCount || definition.rows[0].data_type !== attribute.data_type
              || !isValidSystemAttributeValue({
                data_type: definition.rows[0].data_type,
                validation: { ...(definition.rows[0].validation || {}), ...(definition.rows[0].validation_override || {}) },
              }, attribute.value)) {
              await client.query('ROLLBACK');
              return json({ error: `Variant attribute is invalid or not allowed: ${attribute.key}.` }, 400);
            }
            await client.query(
              `INSERT INTO public.marketplace_variant_attribute_values
               (marketplace_product_id,marketplace_variant_id,definition_id,value)
               VALUES($1,$2,$3,$4)
               ON CONFLICT (marketplace_variant_id,definition_id)
               DO UPDATE SET value=EXCLUDED.value,updated_at=now()`,
              [productId,variantId,definition.rows[0].id,JSON.stringify(attribute.value)],
            );
          }
        }
      }
      const missingVariantRequired = await client.query(
        `SELECT v.id, v.sku, d.attribute_key
         FROM public.marketplace_product_variants v
         JOIN public.marketplace_attribute_rules r
           ON r.marketplace_category_id=$2
          AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
          AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_variant_attribute_values av
           ON av.marketplace_variant_id=v.id AND av.definition_id=d.id
         WHERE v.marketplace_product_id=$1 AND v.is_active IS TRUE
           AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (av.id IS NULL OR av.value IS NULL OR av.value='null'::jsonb
             OR av.value='\"\"'::jsonb
             OR (jsonb_typeof(av.value)='string' AND btrim(av.value #>> '{}')=''))`,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingVariantRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'Required variant attributes are missing: ' + missingVariantRequired.rows.map(row => row.sku + ':' + row.attribute_key).join(', ') + '.' }, 400);
      }
    }
    if (Array.isArray(body.attributes)) {
      // Replace only attributes applicable to this product's current taxonomy.
      // Values from other categories remain preserved but are never publicly resolved.
      await client.query(
        `DELETE FROM public.marketplace_product_attribute_values pav
         USING public.product_attribute_definitions d
         WHERE pav.definition_id = d.id
           AND pav.marketplace_product_id = $1
           AND d.scope = 'system'
           AND NOT EXISTS (
             SELECT 1
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=$2
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
               AND r.is_active IS TRUE
               AND r.is_variant_defining IS NOT TRUE
           )`,
        [productId, t.category_id, t.subcategory_id],
      );
    }
    for (const a of p.attributes) {
      const systemDefinition = await client.query(
        "SELECT id,data_type,validation FROM public.product_attribute_definitions WHERE attribute_key=$1 AND scope='system' AND is_active IS TRUE",
        [a.key],
      );
      let definitionId;
      if (systemDefinition.rowCount) {
        const applicableRule = await client.query(
          `SELECT validation_override, is_variant_defining
           FROM public.marketplace_attribute_rules
           WHERE definition_id = $1
             AND marketplace_category_id = $2
             AND (marketplace_subcategory_id IS NULL OR marketplace_subcategory_id = $3)
             AND is_active IS TRUE
           ORDER BY (marketplace_subcategory_id IS NOT NULL) DESC
           LIMIT 1`,
          [systemDefinition.rows[0].id, t.category_id, t.subcategory_id],
        );
        const definition = {
          ...systemDefinition.rows[0],
          validation: {
            ...(systemDefinition.rows[0].validation || {}),
            ...(applicableRule.rows[0]?.validation_override || {}),
          },
        };
        if (!applicableRule.rowCount
          || applicableRule.rows[0].is_variant_defining === true
          || systemDefinition.rows[0].data_type !== a.data_type
          || !isValidSystemAttributeValue(definition, a.value)) {
          await client.query('ROLLBACK');
          return json({ error: `Attribute value is invalid or not allowed for this category: ${a.key}.` }, 400);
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
        await client.query('ROLLBACK');
        return json({ error: `Unknown or inactive marketplace attribute: ${a.key}.` }, 400);
      }
      await client.query(
        'INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) VALUES($1,$2,$3) ON CONFLICT(marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',
        [productId,definitionId,JSON.stringify(a.value)],
      );
    }
    {
      const missingRequired = await client.query(
        `SELECT d.attribute_key
         FROM public.marketplace_attribute_rules r
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_product_attribute_values v
           ON v.definition_id=d.id AND v.marketplace_product_id=$1
         WHERE r.marketplace_category_id=$2
           AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
           AND r.is_active IS TRUE AND r.is_variant_defining IS NOT TRUE AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (v.id IS NULL OR v.value IS NULL OR v.value='null'::jsonb OR v.value='""'::jsonb OR (jsonb_typeof(v.value)='string' AND btrim(v.value #>> '{}')=''))
         ORDER BY r.sort_order
        `,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: `Required product attributes are missing: ${missingRequired.rows.map((row) => row.attribute_key).join(', ')}.` }, 400);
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
    const [variantRows, attributeRows, variantAttributeRows] = await Promise.all([
      client.query(
        'SELECT id, marketplace_product_id, sku, name, price, supplier_cost, options, is_active, sort_order FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 ORDER BY sort_order',
        [productId],
      ),
      client.query(
        `SELECT d.attribute_key, d.label, d.data_type, d.unit, d.validation,
                d.is_required, d.sort_order, d.is_active, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_product_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id IS NULL
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         WHERE v.marketplace_product_id=$1 AND (
           d.scope='marketplace'
           OR EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=$2
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=$3)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS NOT TRUE
           )
         )`,
        [productId,t.category_id,t.subcategory_id],
      ),
      client.query(
        `SELECT v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit,
                d.validation, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_variant_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id=v.marketplace_variant_id
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
         WHERE v.marketplace_product_id=$1 AND d.scope='system'
           AND EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=mp.marketplace_category_id
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS TRUE
           )`,
        [productId],
      ),
    ]);
    await client.query('COMMIT');
    return json({
      product: {
        ...hydrated.rows[0],
        variants: variantRows.rows.map(variant => ({ ...variant, attributes: variantAttributeRows.rows.filter(attribute => attribute.marketplace_variant_id === variant.id).map(({ marketplace_variant_id, ...attribute }) => attribute) })),
        attributes: attributeRows.rows,
      },
    }, update ? 200 : 201);
  } catch(e) { await client.query('ROLLBACK').catch(()=>{}); if(e?.code==='23505') return json({ error:'Product or variant SKU is already in use.' },409); throw e; } finally { client.release(); }
}

async function verifyAttribute(body, admin) {
  const productId = String(body?.product_id || '');
  const variantId = body?.variant_id == null ? null : String(body.variant_id);
  const attributeKey = String(body?.attribute_key || '');
  const decision = body?.decision;
  const evidenceReference = typeof body?.evidence_reference === 'string' ? body.evidence_reference.trim() : '';
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

  if (!uuidPattern.test(productId) || (variantId && !uuidPattern.test(variantId))
    || !/^[a-z][a-z0-9_]{0,79}$/.test(attributeKey)
    || !['verified', 'rejected'].includes(decision)
    || evidenceReference.length < 3 || evidenceReference.length > 2048
    || notes.length > 2000) {
    return json({ error: 'A valid product, attribute, decision and evidence reference are required.' }, 400, {
      'Cache-Control': 'private, no-store',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const product = await client.query(
      'SELECT marketplace_category_id, marketplace_subcategory_id FROM public.marketplace_products WHERE id=$1 FOR UPDATE',
      [productId],
    );
    if (!product.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Product not found.' }, 404, { 'Cache-Control': 'private, no-store' });
    }
    const taxonomy = product.rows[0];
    const definition = await client.query(
      `SELECT d.id, d.validation, r.validation_override, r.is_variant_defining
       FROM public.product_attribute_definitions d
       JOIN public.marketplace_attribute_rules r
         ON r.definition_id=d.id AND r.marketplace_category_id=$2
        AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
        AND r.is_active IS TRUE
       WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
       ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
      [attributeKey, taxonomy.marketplace_category_id, taxonomy.marketplace_subcategory_id],
    );
    if (!definition.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'This attribute is not applicable to the product taxonomy.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const rule = definition.rows[0];
    const validation = { ...(rule.validation || {}), ...(rule.validation_override || {}) };
    if (validation.verifiedOnly !== true) {
      await client.query('ROLLBACK');
      return json({ error: 'Only attributes marked as requiring independent verification can be verified here.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    let valueResult;
    if (variantId) {
      if (rule.is_variant_defining !== true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute belongs to the parent product, not a variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_variant_attribute_values WHERE marketplace_product_id=$1 AND marketplace_variant_id=$2 AND definition_id=$3',
        [productId, variantId, rule.id],
      );
    } else {
      if (rule.is_variant_defining === true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute must be verified against a specific variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_product_attribute_values WHERE marketplace_product_id=$1 AND definition_id=$2',
        [productId, rule.id],
      );
    }
    if (!valueResult.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Enter an attribute value before recording its verification.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const verifierId = uuidPattern.test(String(admin?.id || '')) ? admin.id : null;
    const verifierEmail = typeof admin?.email === 'string' ? admin.email : null;
    const inserted = await client.query(
      `INSERT INTO public.marketplace_attribute_verification_events
       (marketplace_product_id, marketplace_variant_id, definition_id, owner_scope,
        value_snapshot, decision, verifier_id, verifier_email, evidence_reference, notes)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING decision, verifier_id, verifier_email, created_at,
                 evidence_reference, value_snapshot`,
      [productId, variantId, rule.id, variantId ? 'variant' : 'product',
        JSON.stringify(valueResult.rows[0].value), decision, verifierId, verifierEmail,
        evidenceReference, notes || null],
    );
    await client.query('COMMIT');
    return json({ verification: inserted.rows[0] }, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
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
    if (request.method === 'GET') {
      const url = new URL(request.url);
      if (url.searchParams.get('scope') === 'attributes') return await listAttributeDefinitions(request);
      return await list(request);
    }
    if (!['POST','PATCH','DELETE'].includes(request.method)) return json({error:'Method not allowed.'},405,{Allow:'GET, POST, PATCH, DELETE'});
    const auth=await superAdmin(request); if(auth.response) return auth.response;
    let body; try { body=await request.json(); } catch { return json({error:'Malformed JSON.'},400); }
    if(request.method==='DELETE') return await remove(body);
    if (request.method === 'PATCH' && body?.action === 'verify-attribute') {
      return await verifyAttribute(body, auth.admin);
    }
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
 + vals.length); }
  if (sub && uuidPattern.test(sub)) { vals.push(sub); filters.push('mp.marketplace_subcategory_id = 
  const productColumns = adminScope
    ? 'mp.*'
    : `mp.id, mp.name, mp.public_description AS description, mp.price, mp.image_url,
       mp.marketplace_category_id, mp.marketplace_subcategory_id,
       mp.is_active,
       CASE WHEN mp.is_test_data IS TRUE THEN TRUE ELSE mp.marketplace_visible END AS marketplace_visible,
       mp.sort_order, mp.is_featured, mp.is_recommended, mp.created_at, mp.updated_at`;
  const variantColumns = adminScope
    ? '*'
    : 'id, marketplace_product_id, name, price, is_active, sort_order';

  const result = await pool.query(`
    WITH sales AS (
      SELECT oi.marketplace_product_id,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled'),0)::int AS sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '7 days'),0)::int AS recent_sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '14 days' AND o.created_at < NOW()-INTERVAL '7 days'),0)::int AS previous_sales_count
      FROM public.marketplace_order_items oi
      JOIN public.marketplace_orders o ON o.id=oi.order_id
      WHERE (o.is_test_data IS NOT TRUE AND o.test_batch_id IS NULL) OR (o.is_test_data IS TRUE AND $1::boolean IS TRUE AND o.test_batch_id = $2)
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
  const publicAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, v.value, visibility.show_on_card, visibility.show_in_detail
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d
      ON d.id = v.definition_id
     AND d.scope = 'system'
     AND d.is_active IS TRUE
    JOIN public.marketplace_products mp
      ON mp.id = v.marketplace_product_id
    JOIN LATERAL (
      SELECT r.show_on_card, r.show_in_detail, r.is_variant_defining, r.validation_override
      FROM public.marketplace_attribute_rules r
      WHERE r.definition_id = d.id
        AND r.marketplace_category_id = mp.marketplace_category_id
        AND (r.marketplace_subcategory_id IS NULL
          OR r.marketplace_subcategory_id = mp.marketplace_subcategory_id)
        AND r.is_active IS TRUE
      ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
      LIMIT 1
    ) visibility ON (visibility.show_in_detail IS TRUE OR visibility.show_on_card IS TRUE)
      AND visibility.is_variant_defining IS NOT TRUE
    LEFT JOIN LATERAL (
      SELECT e.decision, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL
        AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC
      LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND (
        COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
        OR (verification.decision='verified' AND verification.value_snapshot=v.value)
      )
  `;
  const adminAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, d.validation, d.is_required, d.sort_order, d.is_active, v.value,
           verification.decision AS verification_decision,
           verification.verifier_id, verification.verifier_email,
           verification.created_at AS verification_created_at,
           verification.evidence_reference, verification.notes AS verification_notes,
           verification.value_snapshot AS verification_value_snapshot
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d ON d.id = v.definition_id
    JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
    LEFT JOIN LATERAL (
      SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
             e.evidence_reference, e.notes, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND d.scope IN ('marketplace', 'system')
      AND (
        d.scope = 'marketplace'
        OR EXISTS (
          SELECT 1 FROM public.marketplace_attribute_rules r
          WHERE r.id = (
              SELECT applicable.id
              FROM public.marketplace_attribute_rules applicable
              WHERE applicable.definition_id=d.id
                AND applicable.marketplace_category_id=mp.marketplace_category_id
                AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                AND applicable.is_active IS TRUE
              ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
              LIMIT 1
            )
            AND r.is_variant_defining IS NOT TRUE
        )
      )
  `;
  const [vr, ar, varr] = await Promise.all([
    pool.query('SELECT ' + variantColumns + ' FROM public.marketplace_product_variants WHERE marketplace_product_id=ANY($1::uuid[])' + (adminScope ? '' : ' AND is_active IS TRUE') + ' ORDER BY sort_order', [ids]),
    pool.query(adminScope ? adminAttributeSql : publicAttributeSql, [ids]),
    pool.query(
      adminScope
        ? `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, d.validation, v.value,
                  verification.decision AS verification_decision,
                  verification.verifier_id, verification.verifier_email,
                  verification.created_at AS verification_created_at,
                  verification.evidence_reference, verification.notes AS verification_notes,
                  verification.value_snapshot AS verification_value_snapshot
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
           LEFT JOIN LATERAL (
             SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                    e.evidence_reference, e.notes, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC LIMIT 1
           ) verification ON TRUE
           JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND d.scope = 'system' AND d.is_active IS TRUE
             AND EXISTS (
               SELECT 1 FROM public.marketplace_attribute_rules r
               WHERE r.id = (
                   SELECT applicable.id
                   FROM public.marketplace_attribute_rules applicable
                   WHERE applicable.definition_id=d.id
                     AND applicable.marketplace_category_id=mp.marketplace_category_id
                     AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                     AND applicable.is_active IS TRUE
                   ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 )
                 AND r.is_variant_defining IS TRUE
             )`
        : `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, v.value
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
             AND d.scope = 'system' AND d.is_active IS TRUE
           JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
           JOIN LATERAL (
             SELECT r.show_in_detail, r.validation_override
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=mp.marketplace_category_id
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=mp.marketplace_subcategory_id)
               AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
             ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
             LIMIT 1
           ) visibility ON visibility.show_in_detail IS TRUE
           LEFT JOIN LATERAL (
             SELECT e.decision, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id
               AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC
             LIMIT 1
           ) verification ON TRUE
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND (
               COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
               OR (verification.decision='verified' AND verification.value_snapshot=v.value)
             )`,
      [ids],
    )
  ]);
  const vm = new Map(), am = new Map(), vam = new Map();
  for (const v of vr.rows) { const a=vm.get(v.marketplace_product_id)||[]; a.push(v); vm.set(v.marketplace_product_id,a); }
  for (const a of ar.rows) { const b=am.get(a.marketplace_product_id)||[]; b.push(a); am.set(a.marketplace_product_id,b); }
  for (const a of varr.rows) { const b=vam.get(a.marketplace_variant_id)||[]; b.push(a); vam.set(a.marketplace_variant_id,b); }
  return json({ products: result.rows.map(p => {
    const resolvedAttributes = am.get(p.id) || [];
    return {
      ...p,
      variants: (vm.get(p.id) || []).map(variant => ({
        ...variant,
        attributes: (vam.get(variant.id) || []).map(({ marketplace_product_id, marketplace_variant_id, ...attribute }) => attribute),
      })),
      attributes: adminScope
        ? resolvedAttributes
        : resolvedAttributes.filter(attribute => attribute.show_in_detail === true),
      ...(!adminScope ? {
        cardAttributes: resolvedAttributes.filter(attribute => attribute.show_on_card === true),
      } : {}),
    };
  }) }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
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
      saved=await client.query('UPDATE public.marketplace_products SET name=$1,sku=$2,description=$3,price=$4,supplier_cost=$5,image_url=$6,marketplace_category_id=$7,marketplace_subcategory_id=$8,is_active=$9,marketplace_visible=$10,sort_order=$11,is_featured=$12,is_recommended=$13,public_description=$14,updated_at=now() WHERE id=$15 RETURNING *',params.concat([p.is_featured,p.is_recommended,p.public_description,body.id]));
      if (!saved.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Product not found.' }, 404); }
    } else saved=await client.query("INSERT INTO public.marketplace_products(name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,is_featured,is_recommended,product_source,public_description) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'platform',$14) RETURNING *",params.concat([p.is_featured,p.is_recommended,p.public_description]));
    const productId=saved.rows[0].id;
    // An omitted variants field means the caller is editing product-level
    // details only. Preserve existing variant IDs and inventory references.
    if (Array.isArray(body.variants)) {
      // Retire omitted variants only after the supplied IDs have been reconciled.
      await client.query(
        'UPDATE public.marketplace_product_variants SET is_active=FALSE, updated_at=now() WHERE marketplace_product_id=$1',
        [productId],
      );
      for (const [i,v] of p.variants.entries()) {
        const variant = v.id && uuidPattern.test(String(v.id))
          ? await client.query(
              `UPDATE public.marketplace_product_variants
               SET sku=$1,name=$2,price=$3,supplier_cost=$4,options=$5,sort_order=$6,is_active=$7,updated_at=now()
               WHERE id=$8 AND marketplace_product_id=$9 RETURNING id`,
              [v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false,v.id,productId],
            )
          : await client.query(
              `INSERT INTO public.marketplace_product_variants
                 (marketplace_product_id,sku,name,price,supplier_cost,options,sort_order,is_active)
               VALUES($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (sku) DO UPDATE SET
                 name=EXCLUDED.name, price=EXCLUDED.price, supplier_cost=EXCLUDED.supplier_cost,
                 options=EXCLUDED.options, sort_order=EXCLUDED.sort_order,
                 is_active=EXCLUDED.is_active, updated_at=now()
               WHERE marketplace_product_variants.marketplace_product_id=EXCLUDED.marketplace_product_id
               RETURNING id`,
              [productId,v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false],
            );
        if (!variant.rowCount) {
          throw Object.assign(new Error('Variant ID or SKU is invalid or belongs to another product.'), { code: '23505' });
        }
        const variantId = variant.rows[0].id;
        if (Array.isArray(v.attributes)) {
          // Replace only editable values. Verified-only values and their audit
          // snapshots remain intact until the dedicated verification workflow changes them.
          await client.query(
            `DELETE FROM public.marketplace_variant_attribute_values av
             USING public.product_attribute_definitions d
             WHERE av.definition_id=d.id AND av.marketplace_variant_id=$1
               AND NOT EXISTS (
                 SELECT 1
                 FROM LATERAL (
                   SELECT r.is_variant_defining, r.validation_override
                   FROM public.marketplace_attribute_rules r
                   WHERE r.definition_id=d.id
                     AND r.marketplace_category_id=$2
                     AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                     AND r.is_active IS TRUE
                   ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 ) applicable
                 WHERE applicable.is_variant_defining IS TRUE
                   AND COALESCE((d.validation || applicable.validation_override)->>'verifiedOnly','false') = 'true'
               )`,
            [variantId,t.category_id,t.subcategory_id],
          );
          for (const attribute of v.attributes) {
            const definition = await client.query(
              `SELECT d.id, d.data_type, d.validation, r.validation_override
               FROM public.product_attribute_definitions d
               JOIN public.marketplace_attribute_rules r
                 ON r.definition_id=d.id AND r.marketplace_category_id=$2
                AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
               WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
               ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
              [attribute.key,t.category_id,t.subcategory_id],
            );
            if (!definition.rowCount || definition.rows[0].data_type !== attribute.data_type
              || !isValidSystemAttributeValue({
                data_type: definition.rows[0].data_type,
                validation: { ...(definition.rows[0].validation || {}), ...(definition.rows[0].validation_override || {}) },
              }, attribute.value)) {
              await client.query('ROLLBACK');
              return json({ error: `Variant attribute is invalid or not allowed: ${attribute.key}.` }, 400);
            }
            await client.query(
              `INSERT INTO public.marketplace_variant_attribute_values
               (marketplace_product_id,marketplace_variant_id,definition_id,value)
               VALUES($1,$2,$3,$4)
               ON CONFLICT (marketplace_variant_id,definition_id)
               DO UPDATE SET value=EXCLUDED.value,updated_at=now()`,
              [productId,variantId,definition.rows[0].id,JSON.stringify(attribute.value)],
            );
          }
        }
      }
      const missingVariantRequired = await client.query(
        `SELECT v.id, v.sku, d.attribute_key
         FROM public.marketplace_product_variants v
         JOIN public.marketplace_attribute_rules r
           ON r.marketplace_category_id=$2
          AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
          AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_variant_attribute_values av
           ON av.marketplace_variant_id=v.id AND av.definition_id=d.id
         WHERE v.marketplace_product_id=$1 AND v.is_active IS TRUE
           AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (av.id IS NULL OR av.value IS NULL OR av.value='null'::jsonb
             OR av.value='\"\"'::jsonb
             OR (jsonb_typeof(av.value)='string' AND btrim(av.value #>> '{}')=''))`,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingVariantRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'Required variant attributes are missing: ' + missingVariantRequired.rows.map(row => row.sku + ':' + row.attribute_key).join(', ') + '.' }, 400);
      }
    }
    if (Array.isArray(body.attributes)) {
      // Replace only attributes applicable to this product's current taxonomy.
      // Values from other categories remain preserved but are never publicly resolved.
      await client.query(
        `DELETE FROM public.marketplace_product_attribute_values pav
         USING public.product_attribute_definitions d
         WHERE pav.definition_id = d.id
           AND pav.marketplace_product_id = $1
           AND d.scope = 'system'
           AND NOT EXISTS (
             SELECT 1
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=$2
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
               AND r.is_active IS TRUE
               AND r.is_variant_defining IS NOT TRUE
           )`,
        [productId, t.category_id, t.subcategory_id],
      );
    }
    for (const a of p.attributes) {
      const systemDefinition = await client.query(
        "SELECT id,data_type,validation FROM public.product_attribute_definitions WHERE attribute_key=$1 AND scope='system' AND is_active IS TRUE",
        [a.key],
      );
      let definitionId;
      if (systemDefinition.rowCount) {
        const applicableRule = await client.query(
          `SELECT validation_override, is_variant_defining
           FROM public.marketplace_attribute_rules
           WHERE definition_id = $1
             AND marketplace_category_id = $2
             AND (marketplace_subcategory_id IS NULL OR marketplace_subcategory_id = $3)
             AND is_active IS TRUE
           ORDER BY (marketplace_subcategory_id IS NOT NULL) DESC
           LIMIT 1`,
          [systemDefinition.rows[0].id, t.category_id, t.subcategory_id],
        );
        const definition = {
          ...systemDefinition.rows[0],
          validation: {
            ...(systemDefinition.rows[0].validation || {}),
            ...(applicableRule.rows[0]?.validation_override || {}),
          },
        };
        if (!applicableRule.rowCount
          || applicableRule.rows[0].is_variant_defining === true
          || systemDefinition.rows[0].data_type !== a.data_type
          || !isValidSystemAttributeValue(definition, a.value)) {
          await client.query('ROLLBACK');
          return json({ error: `Attribute value is invalid or not allowed for this category: ${a.key}.` }, 400);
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
        await client.query('ROLLBACK');
        return json({ error: `Unknown or inactive marketplace attribute: ${a.key}.` }, 400);
      }
      await client.query(
        'INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) VALUES($1,$2,$3) ON CONFLICT(marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',
        [productId,definitionId,JSON.stringify(a.value)],
      );
    }
    {
      const missingRequired = await client.query(
        `SELECT d.attribute_key
         FROM public.marketplace_attribute_rules r
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_product_attribute_values v
           ON v.definition_id=d.id AND v.marketplace_product_id=$1
         WHERE r.marketplace_category_id=$2
           AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
           AND r.is_active IS TRUE AND r.is_variant_defining IS NOT TRUE AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (v.id IS NULL OR v.value IS NULL OR v.value='null'::jsonb OR v.value='""'::jsonb OR (jsonb_typeof(v.value)='string' AND btrim(v.value #>> '{}')=''))
         ORDER BY r.sort_order
        `,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: `Required product attributes are missing: ${missingRequired.rows.map((row) => row.attribute_key).join(', ')}.` }, 400);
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
    const [variantRows, attributeRows, variantAttributeRows] = await Promise.all([
      client.query(
        'SELECT id, marketplace_product_id, sku, name, price, supplier_cost, options, is_active, sort_order FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 ORDER BY sort_order',
        [productId],
      ),
      client.query(
        `SELECT d.attribute_key, d.label, d.data_type, d.unit, d.validation,
                d.is_required, d.sort_order, d.is_active, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_product_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id IS NULL
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         WHERE v.marketplace_product_id=$1 AND (
           d.scope='marketplace'
           OR EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=$2
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=$3)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS NOT TRUE
           )
         )`,
        [productId,t.category_id,t.subcategory_id],
      ),
      client.query(
        `SELECT v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit,
                d.validation, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_variant_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id=v.marketplace_variant_id
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
         WHERE v.marketplace_product_id=$1 AND d.scope='system'
           AND EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=mp.marketplace_category_id
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS TRUE
           )`,
        [productId],
      ),
    ]);
    await client.query('COMMIT');
    return json({
      product: {
        ...hydrated.rows[0],
        variants: variantRows.rows.map(variant => ({ ...variant, attributes: variantAttributeRows.rows.filter(attribute => attribute.marketplace_variant_id === variant.id).map(({ marketplace_variant_id, ...attribute }) => attribute) })),
        attributes: attributeRows.rows,
      },
    }, update ? 200 : 201);
  } catch(e) { await client.query('ROLLBACK').catch(()=>{}); if(e?.code==='23505') return json({ error:'Product or variant SKU is already in use.' },409); throw e; } finally { client.release(); }
}

async function verifyAttribute(body, admin) {
  const productId = String(body?.product_id || '');
  const variantId = body?.variant_id == null ? null : String(body.variant_id);
  const attributeKey = String(body?.attribute_key || '');
  const decision = body?.decision;
  const evidenceReference = typeof body?.evidence_reference === 'string' ? body.evidence_reference.trim() : '';
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

  if (!uuidPattern.test(productId) || (variantId && !uuidPattern.test(variantId))
    || !/^[a-z][a-z0-9_]{0,79}$/.test(attributeKey)
    || !['verified', 'rejected'].includes(decision)
    || evidenceReference.length < 3 || evidenceReference.length > 2048
    || notes.length > 2000) {
    return json({ error: 'A valid product, attribute, decision and evidence reference are required.' }, 400, {
      'Cache-Control': 'private, no-store',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const product = await client.query(
      'SELECT marketplace_category_id, marketplace_subcategory_id FROM public.marketplace_products WHERE id=$1 FOR UPDATE',
      [productId],
    );
    if (!product.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Product not found.' }, 404, { 'Cache-Control': 'private, no-store' });
    }
    const taxonomy = product.rows[0];
    const definition = await client.query(
      `SELECT d.id, d.validation, r.validation_override, r.is_variant_defining
       FROM public.product_attribute_definitions d
       JOIN public.marketplace_attribute_rules r
         ON r.definition_id=d.id AND r.marketplace_category_id=$2
        AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
        AND r.is_active IS TRUE
       WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
       ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
      [attributeKey, taxonomy.marketplace_category_id, taxonomy.marketplace_subcategory_id],
    );
    if (!definition.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'This attribute is not applicable to the product taxonomy.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const rule = definition.rows[0];
    const validation = { ...(rule.validation || {}), ...(rule.validation_override || {}) };
    if (validation.verifiedOnly !== true) {
      await client.query('ROLLBACK');
      return json({ error: 'Only attributes marked as requiring independent verification can be verified here.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    let valueResult;
    if (variantId) {
      if (rule.is_variant_defining !== true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute belongs to the parent product, not a variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_variant_attribute_values WHERE marketplace_product_id=$1 AND marketplace_variant_id=$2 AND definition_id=$3',
        [productId, variantId, rule.id],
      );
    } else {
      if (rule.is_variant_defining === true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute must be verified against a specific variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_product_attribute_values WHERE marketplace_product_id=$1 AND definition_id=$2',
        [productId, rule.id],
      );
    }
    if (!valueResult.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Enter an attribute value before recording its verification.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const verifierId = uuidPattern.test(String(admin?.id || '')) ? admin.id : null;
    const verifierEmail = typeof admin?.email === 'string' ? admin.email : null;
    const inserted = await client.query(
      `INSERT INTO public.marketplace_attribute_verification_events
       (marketplace_product_id, marketplace_variant_id, definition_id, owner_scope,
        value_snapshot, decision, verifier_id, verifier_email, evidence_reference, notes)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING decision, verifier_id, verifier_email, created_at,
                 evidence_reference, value_snapshot`,
      [productId, variantId, rule.id, variantId ? 'variant' : 'product',
        JSON.stringify(valueResult.rows[0].value), decision, verifierId, verifierEmail,
        evidenceReference, notes || null],
    );
    await client.query('COMMIT');
    return json({ verification: inserted.rows[0] }, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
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
    if (request.method === 'GET') {
      const url = new URL(request.url);
      if (url.searchParams.get('scope') === 'attributes') return await listAttributeDefinitions(request);
      return await list(request);
    }
    if (!['POST','PATCH','DELETE'].includes(request.method)) return json({error:'Method not allowed.'},405,{Allow:'GET, POST, PATCH, DELETE'});
    const auth=await superAdmin(request); if(auth.response) return auth.response;
    let body; try { body=await request.json(); } catch { return json({error:'Malformed JSON.'},400); }
    if(request.method==='DELETE') return await remove(body);
    if (request.method === 'PATCH' && body?.action === 'verify-attribute') {
      return await verifyAttribute(body, auth.admin);
    }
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
 + vals.length);
  }
  const cat = url.searchParams.get('category');
  const sub = url.searchParams.get('subcategory_id');
  if (cat) { vals.push(cat); filters.push('mc.slug = $' + vals.length); }
  if (sub && uuidPattern.test(sub)) { vals.push(sub); filters.push('mp.marketplace_subcategory_id = $' + vals.length); }
  const productColumns = adminScope
    ? 'mp.*'
    : `mp.id, mp.name, mp.public_description AS description, mp.price, mp.image_url,
       mp.marketplace_category_id, mp.marketplace_subcategory_id,
       mp.is_active,
       CASE WHEN mp.is_test_data IS TRUE THEN TRUE ELSE mp.marketplace_visible END AS marketplace_visible,
       mp.sort_order, mp.is_featured, mp.is_recommended, mp.created_at, mp.updated_at`;
  const variantColumns = adminScope
    ? '*'
    : 'id, marketplace_product_id, name, price, is_active, sort_order';

  const result = await pool.query(`
    WITH sales AS (
      SELECT oi.marketplace_product_id,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled'),0)::int AS sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '7 days'),0)::int AS recent_sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '14 days' AND o.created_at < NOW()-INTERVAL '7 days'),0)::int AS previous_sales_count
      FROM public.marketplace_order_items oi
      JOIN public.marketplace_orders o ON o.id=oi.order_id
      WHERE (o.is_test_data IS NOT TRUE AND o.test_batch_id IS NULL) OR (o.is_test_data IS TRUE AND $1::boolean IS TRUE AND o.test_batch_id = $2)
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
  const publicAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, v.value, visibility.show_on_card, visibility.show_in_detail
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d
      ON d.id = v.definition_id
     AND d.scope = 'system'
     AND d.is_active IS TRUE
    JOIN public.marketplace_products mp
      ON mp.id = v.marketplace_product_id
    JOIN LATERAL (
      SELECT r.show_on_card, r.show_in_detail, r.is_variant_defining, r.validation_override
      FROM public.marketplace_attribute_rules r
      WHERE r.definition_id = d.id
        AND r.marketplace_category_id = mp.marketplace_category_id
        AND (r.marketplace_subcategory_id IS NULL
          OR r.marketplace_subcategory_id = mp.marketplace_subcategory_id)
        AND r.is_active IS TRUE
      ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
      LIMIT 1
    ) visibility ON (visibility.show_in_detail IS TRUE OR visibility.show_on_card IS TRUE)
      AND visibility.is_variant_defining IS NOT TRUE
    LEFT JOIN LATERAL (
      SELECT e.decision, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL
        AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC
      LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND (
        COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
        OR (verification.decision='verified' AND verification.value_snapshot=v.value)
      )
  `;
  const adminAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, d.validation, d.is_required, d.sort_order, d.is_active, v.value,
           verification.decision AS verification_decision,
           verification.verifier_id, verification.verifier_email,
           verification.created_at AS verification_created_at,
           verification.evidence_reference, verification.notes AS verification_notes,
           verification.value_snapshot AS verification_value_snapshot
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d ON d.id = v.definition_id
    JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
    LEFT JOIN LATERAL (
      SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
             e.evidence_reference, e.notes, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND d.scope IN ('marketplace', 'system')
      AND (
        d.scope = 'marketplace'
        OR EXISTS (
          SELECT 1 FROM public.marketplace_attribute_rules r
          WHERE r.id = (
              SELECT applicable.id
              FROM public.marketplace_attribute_rules applicable
              WHERE applicable.definition_id=d.id
                AND applicable.marketplace_category_id=mp.marketplace_category_id
                AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                AND applicable.is_active IS TRUE
              ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
              LIMIT 1
            )
            AND r.is_variant_defining IS NOT TRUE
        )
      )
  `;
  const [vr, ar, varr] = await Promise.all([
    pool.query('SELECT ' + variantColumns + ' FROM public.marketplace_product_variants WHERE marketplace_product_id=ANY($1::uuid[])' + (adminScope ? '' : ' AND is_active IS TRUE') + ' ORDER BY sort_order', [ids]),
    pool.query(adminScope ? adminAttributeSql : publicAttributeSql, [ids]),
    pool.query(
      adminScope
        ? `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, d.validation, v.value,
                  verification.decision AS verification_decision,
                  verification.verifier_id, verification.verifier_email,
                  verification.created_at AS verification_created_at,
                  verification.evidence_reference, verification.notes AS verification_notes,
                  verification.value_snapshot AS verification_value_snapshot
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
           LEFT JOIN LATERAL (
             SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                    e.evidence_reference, e.notes, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC LIMIT 1
           ) verification ON TRUE
           JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND d.scope = 'system' AND d.is_active IS TRUE
             AND EXISTS (
               SELECT 1 FROM public.marketplace_attribute_rules r
               WHERE r.id = (
                   SELECT applicable.id
                   FROM public.marketplace_attribute_rules applicable
                   WHERE applicable.definition_id=d.id
                     AND applicable.marketplace_category_id=mp.marketplace_category_id
                     AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                     AND applicable.is_active IS TRUE
                   ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 )
                 AND r.is_variant_defining IS TRUE
             )`
        : `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, v.value
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
             AND d.scope = 'system' AND d.is_active IS TRUE
           JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
           JOIN LATERAL (
             SELECT r.show_in_detail, r.validation_override
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=mp.marketplace_category_id
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=mp.marketplace_subcategory_id)
               AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
             ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
             LIMIT 1
           ) visibility ON visibility.show_in_detail IS TRUE
           LEFT JOIN LATERAL (
             SELECT e.decision, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id
               AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC
             LIMIT 1
           ) verification ON TRUE
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND (
               COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
               OR (verification.decision='verified' AND verification.value_snapshot=v.value)
             )`,
      [ids],
    )
  ]);
  const vm = new Map(), am = new Map(), vam = new Map();
  for (const v of vr.rows) { const a=vm.get(v.marketplace_product_id)||[]; a.push(v); vm.set(v.marketplace_product_id,a); }
  for (const a of ar.rows) { const b=am.get(a.marketplace_product_id)||[]; b.push(a); am.set(a.marketplace_product_id,b); }
  for (const a of varr.rows) { const b=vam.get(a.marketplace_variant_id)||[]; b.push(a); vam.set(a.marketplace_variant_id,b); }
  return json({ products: result.rows.map(p => {
    const resolvedAttributes = am.get(p.id) || [];
    return {
      ...p,
      variants: (vm.get(p.id) || []).map(variant => ({
        ...variant,
        attributes: (vam.get(variant.id) || []).map(({ marketplace_product_id, marketplace_variant_id, ...attribute }) => attribute),
      })),
      attributes: adminScope
        ? resolvedAttributes
        : resolvedAttributes.filter(attribute => attribute.show_in_detail === true),
      ...(!adminScope ? {
        cardAttributes: resolvedAttributes.filter(attribute => attribute.show_on_card === true),
      } : {}),
    };
  }) }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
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
      saved=await client.query('UPDATE public.marketplace_products SET name=$1,sku=$2,description=$3,price=$4,supplier_cost=$5,image_url=$6,marketplace_category_id=$7,marketplace_subcategory_id=$8,is_active=$9,marketplace_visible=$10,sort_order=$11,is_featured=$12,is_recommended=$13,public_description=$14,updated_at=now() WHERE id=$15 RETURNING *',params.concat([p.is_featured,p.is_recommended,p.public_description,body.id]));
      if (!saved.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Product not found.' }, 404); }
    } else saved=await client.query("INSERT INTO public.marketplace_products(name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,is_featured,is_recommended,product_source,public_description) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'platform',$14) RETURNING *",params.concat([p.is_featured,p.is_recommended,p.public_description]));
    const productId=saved.rows[0].id;
    // An omitted variants field means the caller is editing product-level
    // details only. Preserve existing variant IDs and inventory references.
    if (Array.isArray(body.variants)) {
      // Retire omitted variants only after the supplied IDs have been reconciled.
      await client.query(
        'UPDATE public.marketplace_product_variants SET is_active=FALSE, updated_at=now() WHERE marketplace_product_id=$1',
        [productId],
      );
      for (const [i,v] of p.variants.entries()) {
        const variant = v.id && uuidPattern.test(String(v.id))
          ? await client.query(
              `UPDATE public.marketplace_product_variants
               SET sku=$1,name=$2,price=$3,supplier_cost=$4,options=$5,sort_order=$6,is_active=$7,updated_at=now()
               WHERE id=$8 AND marketplace_product_id=$9 RETURNING id`,
              [v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false,v.id,productId],
            )
          : await client.query(
              `INSERT INTO public.marketplace_product_variants
                 (marketplace_product_id,sku,name,price,supplier_cost,options,sort_order,is_active)
               VALUES($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (sku) DO UPDATE SET
                 name=EXCLUDED.name, price=EXCLUDED.price, supplier_cost=EXCLUDED.supplier_cost,
                 options=EXCLUDED.options, sort_order=EXCLUDED.sort_order,
                 is_active=EXCLUDED.is_active, updated_at=now()
               WHERE marketplace_product_variants.marketplace_product_id=EXCLUDED.marketplace_product_id
               RETURNING id`,
              [productId,v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false],
            );
        if (!variant.rowCount) {
          throw Object.assign(new Error('Variant ID or SKU is invalid or belongs to another product.'), { code: '23505' });
        }
        const variantId = variant.rows[0].id;
        if (Array.isArray(v.attributes)) {
          // Replace only editable values. Verified-only values and their audit
          // snapshots remain intact until the dedicated verification workflow changes them.
          await client.query(
            `DELETE FROM public.marketplace_variant_attribute_values av
             USING public.product_attribute_definitions d
             WHERE av.definition_id=d.id AND av.marketplace_variant_id=$1
               AND NOT EXISTS (
                 SELECT 1
                 FROM LATERAL (
                   SELECT r.is_variant_defining, r.validation_override
                   FROM public.marketplace_attribute_rules r
                   WHERE r.definition_id=d.id
                     AND r.marketplace_category_id=$2
                     AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                     AND r.is_active IS TRUE
                   ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 ) applicable
                 WHERE applicable.is_variant_defining IS TRUE
                   AND COALESCE((d.validation || applicable.validation_override)->>'verifiedOnly','false') = 'true'
               )`,
            [variantId,t.category_id,t.subcategory_id],
          );
          for (const attribute of v.attributes) {
            const definition = await client.query(
              `SELECT d.id, d.data_type, d.validation, r.validation_override
               FROM public.product_attribute_definitions d
               JOIN public.marketplace_attribute_rules r
                 ON r.definition_id=d.id AND r.marketplace_category_id=$2
                AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
               WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
               ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
              [attribute.key,t.category_id,t.subcategory_id],
            );
            if (!definition.rowCount || definition.rows[0].data_type !== attribute.data_type
              || !isValidSystemAttributeValue({
                data_type: definition.rows[0].data_type,
                validation: { ...(definition.rows[0].validation || {}), ...(definition.rows[0].validation_override || {}) },
              }, attribute.value)) {
              await client.query('ROLLBACK');
              return json({ error: `Variant attribute is invalid or not allowed: ${attribute.key}.` }, 400);
            }
            await client.query(
              `INSERT INTO public.marketplace_variant_attribute_values
               (marketplace_product_id,marketplace_variant_id,definition_id,value)
               VALUES($1,$2,$3,$4)
               ON CONFLICT (marketplace_variant_id,definition_id)
               DO UPDATE SET value=EXCLUDED.value,updated_at=now()`,
              [productId,variantId,definition.rows[0].id,JSON.stringify(attribute.value)],
            );
          }
        }
      }
      const missingVariantRequired = await client.query(
        `SELECT v.id, v.sku, d.attribute_key
         FROM public.marketplace_product_variants v
         JOIN public.marketplace_attribute_rules r
           ON r.marketplace_category_id=$2
          AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
          AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_variant_attribute_values av
           ON av.marketplace_variant_id=v.id AND av.definition_id=d.id
         WHERE v.marketplace_product_id=$1 AND v.is_active IS TRUE
           AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (av.id IS NULL OR av.value IS NULL OR av.value='null'::jsonb
             OR av.value='\"\"'::jsonb
             OR (jsonb_typeof(av.value)='string' AND btrim(av.value #>> '{}')=''))`,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingVariantRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'Required variant attributes are missing: ' + missingVariantRequired.rows.map(row => row.sku + ':' + row.attribute_key).join(', ') + '.' }, 400);
      }
    }
    if (Array.isArray(body.attributes)) {
      // Replace only attributes applicable to this product's current taxonomy.
      // Values from other categories remain preserved but are never publicly resolved.
      await client.query(
        `DELETE FROM public.marketplace_product_attribute_values pav
         USING public.product_attribute_definitions d
         WHERE pav.definition_id = d.id
           AND pav.marketplace_product_id = $1
           AND d.scope = 'system'
           AND NOT EXISTS (
             SELECT 1
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=$2
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
               AND r.is_active IS TRUE
               AND r.is_variant_defining IS NOT TRUE
           )`,
        [productId, t.category_id, t.subcategory_id],
      );
    }
    for (const a of p.attributes) {
      const systemDefinition = await client.query(
        "SELECT id,data_type,validation FROM public.product_attribute_definitions WHERE attribute_key=$1 AND scope='system' AND is_active IS TRUE",
        [a.key],
      );
      let definitionId;
      if (systemDefinition.rowCount) {
        const applicableRule = await client.query(
          `SELECT validation_override, is_variant_defining
           FROM public.marketplace_attribute_rules
           WHERE definition_id = $1
             AND marketplace_category_id = $2
             AND (marketplace_subcategory_id IS NULL OR marketplace_subcategory_id = $3)
             AND is_active IS TRUE
           ORDER BY (marketplace_subcategory_id IS NOT NULL) DESC
           LIMIT 1`,
          [systemDefinition.rows[0].id, t.category_id, t.subcategory_id],
        );
        const definition = {
          ...systemDefinition.rows[0],
          validation: {
            ...(systemDefinition.rows[0].validation || {}),
            ...(applicableRule.rows[0]?.validation_override || {}),
          },
        };
        if (!applicableRule.rowCount
          || applicableRule.rows[0].is_variant_defining === true
          || systemDefinition.rows[0].data_type !== a.data_type
          || !isValidSystemAttributeValue(definition, a.value)) {
          await client.query('ROLLBACK');
          return json({ error: `Attribute value is invalid or not allowed for this category: ${a.key}.` }, 400);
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
        await client.query('ROLLBACK');
        return json({ error: `Unknown or inactive marketplace attribute: ${a.key}.` }, 400);
      }
      await client.query(
        'INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) VALUES($1,$2,$3) ON CONFLICT(marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',
        [productId,definitionId,JSON.stringify(a.value)],
      );
    }
    {
      const missingRequired = await client.query(
        `SELECT d.attribute_key
         FROM public.marketplace_attribute_rules r
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_product_attribute_values v
           ON v.definition_id=d.id AND v.marketplace_product_id=$1
         WHERE r.marketplace_category_id=$2
           AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
           AND r.is_active IS TRUE AND r.is_variant_defining IS NOT TRUE AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (v.id IS NULL OR v.value IS NULL OR v.value='null'::jsonb OR v.value='""'::jsonb OR (jsonb_typeof(v.value)='string' AND btrim(v.value #>> '{}')=''))
         ORDER BY r.sort_order
        `,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: `Required product attributes are missing: ${missingRequired.rows.map((row) => row.attribute_key).join(', ')}.` }, 400);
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
    const [variantRows, attributeRows, variantAttributeRows] = await Promise.all([
      client.query(
        'SELECT id, marketplace_product_id, sku, name, price, supplier_cost, options, is_active, sort_order FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 ORDER BY sort_order',
        [productId],
      ),
      client.query(
        `SELECT d.attribute_key, d.label, d.data_type, d.unit, d.validation,
                d.is_required, d.sort_order, d.is_active, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_product_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id IS NULL
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         WHERE v.marketplace_product_id=$1 AND (
           d.scope='marketplace'
           OR EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=$2
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=$3)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS NOT TRUE
           )
         )`,
        [productId,t.category_id,t.subcategory_id],
      ),
      client.query(
        `SELECT v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit,
                d.validation, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_variant_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id=v.marketplace_variant_id
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
         WHERE v.marketplace_product_id=$1 AND d.scope='system'
           AND EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=mp.marketplace_category_id
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS TRUE
           )`,
        [productId],
      ),
    ]);
    await client.query('COMMIT');
    return json({
      product: {
        ...hydrated.rows[0],
        variants: variantRows.rows.map(variant => ({ ...variant, attributes: variantAttributeRows.rows.filter(attribute => attribute.marketplace_variant_id === variant.id).map(({ marketplace_variant_id, ...attribute }) => attribute) })),
        attributes: attributeRows.rows,
      },
    }, update ? 200 : 201);
  } catch(e) { await client.query('ROLLBACK').catch(()=>{}); if(e?.code==='23505') return json({ error:'Product or variant SKU is already in use.' },409); throw e; } finally { client.release(); }
}

async function verifyAttribute(body, admin) {
  const productId = String(body?.product_id || '');
  const variantId = body?.variant_id == null ? null : String(body.variant_id);
  const attributeKey = String(body?.attribute_key || '');
  const decision = body?.decision;
  const evidenceReference = typeof body?.evidence_reference === 'string' ? body.evidence_reference.trim() : '';
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

  if (!uuidPattern.test(productId) || (variantId && !uuidPattern.test(variantId))
    || !/^[a-z][a-z0-9_]{0,79}$/.test(attributeKey)
    || !['verified', 'rejected'].includes(decision)
    || evidenceReference.length < 3 || evidenceReference.length > 2048
    || notes.length > 2000) {
    return json({ error: 'A valid product, attribute, decision and evidence reference are required.' }, 400, {
      'Cache-Control': 'private, no-store',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const product = await client.query(
      'SELECT marketplace_category_id, marketplace_subcategory_id FROM public.marketplace_products WHERE id=$1 FOR UPDATE',
      [productId],
    );
    if (!product.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Product not found.' }, 404, { 'Cache-Control': 'private, no-store' });
    }
    const taxonomy = product.rows[0];
    const definition = await client.query(
      `SELECT d.id, d.validation, r.validation_override, r.is_variant_defining
       FROM public.product_attribute_definitions d
       JOIN public.marketplace_attribute_rules r
         ON r.definition_id=d.id AND r.marketplace_category_id=$2
        AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
        AND r.is_active IS TRUE
       WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
       ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
      [attributeKey, taxonomy.marketplace_category_id, taxonomy.marketplace_subcategory_id],
    );
    if (!definition.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'This attribute is not applicable to the product taxonomy.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const rule = definition.rows[0];
    const validation = { ...(rule.validation || {}), ...(rule.validation_override || {}) };
    if (validation.verifiedOnly !== true) {
      await client.query('ROLLBACK');
      return json({ error: 'Only attributes marked as requiring independent verification can be verified here.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    let valueResult;
    if (variantId) {
      if (rule.is_variant_defining !== true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute belongs to the parent product, not a variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_variant_attribute_values WHERE marketplace_product_id=$1 AND marketplace_variant_id=$2 AND definition_id=$3',
        [productId, variantId, rule.id],
      );
    } else {
      if (rule.is_variant_defining === true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute must be verified against a specific variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_product_attribute_values WHERE marketplace_product_id=$1 AND definition_id=$2',
        [productId, rule.id],
      );
    }
    if (!valueResult.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Enter an attribute value before recording its verification.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const verifierId = uuidPattern.test(String(admin?.id || '')) ? admin.id : null;
    const verifierEmail = typeof admin?.email === 'string' ? admin.email : null;
    const inserted = await client.query(
      `INSERT INTO public.marketplace_attribute_verification_events
       (marketplace_product_id, marketplace_variant_id, definition_id, owner_scope,
        value_snapshot, decision, verifier_id, verifier_email, evidence_reference, notes)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING decision, verifier_id, verifier_email, created_at,
                 evidence_reference, value_snapshot`,
      [productId, variantId, rule.id, variantId ? 'variant' : 'product',
        JSON.stringify(valueResult.rows[0].value), decision, verifierId, verifierEmail,
        evidenceReference, notes || null],
    );
    await client.query('COMMIT');
    return json({ verification: inserted.rows[0] }, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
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
    if (request.method === 'GET') {
      const url = new URL(request.url);
      if (url.searchParams.get('scope') === 'attributes') return await listAttributeDefinitions(request);
      return await list(request);
    }
    if (!['POST','PATCH','DELETE'].includes(request.method)) return json({error:'Method not allowed.'},405,{Allow:'GET, POST, PATCH, DELETE'});
    const auth=await superAdmin(request); if(auth.response) return auth.response;
    let body; try { body=await request.json(); } catch { return json({error:'Malformed JSON.'},400); }
    if(request.method==='DELETE') return await remove(body);
    if (request.method === 'PATCH' && body?.action === 'verify-attribute') {
      return await verifyAttribute(body, auth.admin);
    }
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
 + vals.length); }
  const productColumns = adminScope
    ? 'mp.*'
    : `mp.id, mp.name, mp.public_description AS description, mp.price, mp.image_url,
       mp.marketplace_category_id, mp.marketplace_subcategory_id,
       mp.is_active,
       CASE WHEN mp.is_test_data IS TRUE THEN TRUE ELSE mp.marketplace_visible END AS marketplace_visible,
       mp.sort_order, mp.is_featured, mp.is_recommended, mp.created_at, mp.updated_at`;
  const variantColumns = adminScope
    ? '*'
    : 'id, marketplace_product_id, name, price, is_active, sort_order';

  const result = await pool.query(`
    WITH sales AS (
      SELECT oi.marketplace_product_id,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled'),0)::int AS sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '7 days'),0)::int AS recent_sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '14 days' AND o.created_at < NOW()-INTERVAL '7 days'),0)::int AS previous_sales_count
      FROM public.marketplace_order_items oi
      JOIN public.marketplace_orders o ON o.id=oi.order_id
      WHERE (o.is_test_data IS NOT TRUE AND o.test_batch_id IS NULL) OR (o.is_test_data IS TRUE AND $1::boolean IS TRUE AND o.test_batch_id = $2)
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
  const publicAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, v.value, visibility.show_on_card, visibility.show_in_detail
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d
      ON d.id = v.definition_id
     AND d.scope = 'system'
     AND d.is_active IS TRUE
    JOIN public.marketplace_products mp
      ON mp.id = v.marketplace_product_id
    JOIN LATERAL (
      SELECT r.show_on_card, r.show_in_detail, r.is_variant_defining, r.validation_override
      FROM public.marketplace_attribute_rules r
      WHERE r.definition_id = d.id
        AND r.marketplace_category_id = mp.marketplace_category_id
        AND (r.marketplace_subcategory_id IS NULL
          OR r.marketplace_subcategory_id = mp.marketplace_subcategory_id)
        AND r.is_active IS TRUE
      ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
      LIMIT 1
    ) visibility ON (visibility.show_in_detail IS TRUE OR visibility.show_on_card IS TRUE)
      AND visibility.is_variant_defining IS NOT TRUE
    LEFT JOIN LATERAL (
      SELECT e.decision, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL
        AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC
      LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND (
        COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
        OR (verification.decision='verified' AND verification.value_snapshot=v.value)
      )
  `;
  const adminAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, d.validation, d.is_required, d.sort_order, d.is_active, v.value,
           verification.decision AS verification_decision,
           verification.verifier_id, verification.verifier_email,
           verification.created_at AS verification_created_at,
           verification.evidence_reference, verification.notes AS verification_notes,
           verification.value_snapshot AS verification_value_snapshot
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d ON d.id = v.definition_id
    JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
    LEFT JOIN LATERAL (
      SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
             e.evidence_reference, e.notes, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND d.scope IN ('marketplace', 'system')
      AND (
        d.scope = 'marketplace'
        OR EXISTS (
          SELECT 1 FROM public.marketplace_attribute_rules r
          WHERE r.id = (
              SELECT applicable.id
              FROM public.marketplace_attribute_rules applicable
              WHERE applicable.definition_id=d.id
                AND applicable.marketplace_category_id=mp.marketplace_category_id
                AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                AND applicable.is_active IS TRUE
              ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
              LIMIT 1
            )
            AND r.is_variant_defining IS NOT TRUE
        )
      )
  `;
  const [vr, ar, varr] = await Promise.all([
    pool.query('SELECT ' + variantColumns + ' FROM public.marketplace_product_variants WHERE marketplace_product_id=ANY($1::uuid[])' + (adminScope ? '' : ' AND is_active IS TRUE') + ' ORDER BY sort_order', [ids]),
    pool.query(adminScope ? adminAttributeSql : publicAttributeSql, [ids]),
    pool.query(
      adminScope
        ? `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, d.validation, v.value,
                  verification.decision AS verification_decision,
                  verification.verifier_id, verification.verifier_email,
                  verification.created_at AS verification_created_at,
                  verification.evidence_reference, verification.notes AS verification_notes,
                  verification.value_snapshot AS verification_value_snapshot
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
           LEFT JOIN LATERAL (
             SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                    e.evidence_reference, e.notes, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC LIMIT 1
           ) verification ON TRUE
           JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND d.scope = 'system' AND d.is_active IS TRUE
             AND EXISTS (
               SELECT 1 FROM public.marketplace_attribute_rules r
               WHERE r.id = (
                   SELECT applicable.id
                   FROM public.marketplace_attribute_rules applicable
                   WHERE applicable.definition_id=d.id
                     AND applicable.marketplace_category_id=mp.marketplace_category_id
                     AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                     AND applicable.is_active IS TRUE
                   ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 )
                 AND r.is_variant_defining IS TRUE
             )`
        : `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, v.value
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
             AND d.scope = 'system' AND d.is_active IS TRUE
           JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
           JOIN LATERAL (
             SELECT r.show_in_detail, r.validation_override
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=mp.marketplace_category_id
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=mp.marketplace_subcategory_id)
               AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
             ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
             LIMIT 1
           ) visibility ON visibility.show_in_detail IS TRUE
           LEFT JOIN LATERAL (
             SELECT e.decision, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id
               AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC
             LIMIT 1
           ) verification ON TRUE
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND (
               COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
               OR (verification.decision='verified' AND verification.value_snapshot=v.value)
             )`,
      [ids],
    )
  ]);
  const vm = new Map(), am = new Map(), vam = new Map();
  for (const v of vr.rows) { const a=vm.get(v.marketplace_product_id)||[]; a.push(v); vm.set(v.marketplace_product_id,a); }
  for (const a of ar.rows) { const b=am.get(a.marketplace_product_id)||[]; b.push(a); am.set(a.marketplace_product_id,b); }
  for (const a of varr.rows) { const b=vam.get(a.marketplace_variant_id)||[]; b.push(a); vam.set(a.marketplace_variant_id,b); }
  return json({ products: result.rows.map(p => {
    const resolvedAttributes = am.get(p.id) || [];
    return {
      ...p,
      variants: (vm.get(p.id) || []).map(variant => ({
        ...variant,
        attributes: (vam.get(variant.id) || []).map(({ marketplace_product_id, marketplace_variant_id, ...attribute }) => attribute),
      })),
      attributes: adminScope
        ? resolvedAttributes
        : resolvedAttributes.filter(attribute => attribute.show_in_detail === true),
      ...(!adminScope ? {
        cardAttributes: resolvedAttributes.filter(attribute => attribute.show_on_card === true),
      } : {}),
    };
  }) }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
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
      saved=await client.query('UPDATE public.marketplace_products SET name=$1,sku=$2,description=$3,price=$4,supplier_cost=$5,image_url=$6,marketplace_category_id=$7,marketplace_subcategory_id=$8,is_active=$9,marketplace_visible=$10,sort_order=$11,is_featured=$12,is_recommended=$13,public_description=$14,updated_at=now() WHERE id=$15 RETURNING *',params.concat([p.is_featured,p.is_recommended,p.public_description,body.id]));
      if (!saved.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Product not found.' }, 404); }
    } else saved=await client.query("INSERT INTO public.marketplace_products(name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,is_featured,is_recommended,product_source,public_description) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'platform',$14) RETURNING *",params.concat([p.is_featured,p.is_recommended,p.public_description]));
    const productId=saved.rows[0].id;
    // An omitted variants field means the caller is editing product-level
    // details only. Preserve existing variant IDs and inventory references.
    if (Array.isArray(body.variants)) {
      // Retire omitted variants only after the supplied IDs have been reconciled.
      await client.query(
        'UPDATE public.marketplace_product_variants SET is_active=FALSE, updated_at=now() WHERE marketplace_product_id=$1',
        [productId],
      );
      for (const [i,v] of p.variants.entries()) {
        const variant = v.id && uuidPattern.test(String(v.id))
          ? await client.query(
              `UPDATE public.marketplace_product_variants
               SET sku=$1,name=$2,price=$3,supplier_cost=$4,options=$5,sort_order=$6,is_active=$7,updated_at=now()
               WHERE id=$8 AND marketplace_product_id=$9 RETURNING id`,
              [v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false,v.id,productId],
            )
          : await client.query(
              `INSERT INTO public.marketplace_product_variants
                 (marketplace_product_id,sku,name,price,supplier_cost,options,sort_order,is_active)
               VALUES($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (sku) DO UPDATE SET
                 name=EXCLUDED.name, price=EXCLUDED.price, supplier_cost=EXCLUDED.supplier_cost,
                 options=EXCLUDED.options, sort_order=EXCLUDED.sort_order,
                 is_active=EXCLUDED.is_active, updated_at=now()
               WHERE marketplace_product_variants.marketplace_product_id=EXCLUDED.marketplace_product_id
               RETURNING id`,
              [productId,v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false],
            );
        if (!variant.rowCount) {
          throw Object.assign(new Error('Variant ID or SKU is invalid or belongs to another product.'), { code: '23505' });
        }
        const variantId = variant.rows[0].id;
        if (Array.isArray(v.attributes)) {
          // Replace only editable values. Verified-only values and their audit
          // snapshots remain intact until the dedicated verification workflow changes them.
          await client.query(
            `DELETE FROM public.marketplace_variant_attribute_values av
             USING public.product_attribute_definitions d
             WHERE av.definition_id=d.id AND av.marketplace_variant_id=$1
               AND NOT EXISTS (
                 SELECT 1
                 FROM LATERAL (
                   SELECT r.is_variant_defining, r.validation_override
                   FROM public.marketplace_attribute_rules r
                   WHERE r.definition_id=d.id
                     AND r.marketplace_category_id=$2
                     AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                     AND r.is_active IS TRUE
                   ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 ) applicable
                 WHERE applicable.is_variant_defining IS TRUE
                   AND COALESCE((d.validation || applicable.validation_override)->>'verifiedOnly','false') = 'true'
               )`,
            [variantId,t.category_id,t.subcategory_id],
          );
          for (const attribute of v.attributes) {
            const definition = await client.query(
              `SELECT d.id, d.data_type, d.validation, r.validation_override
               FROM public.product_attribute_definitions d
               JOIN public.marketplace_attribute_rules r
                 ON r.definition_id=d.id AND r.marketplace_category_id=$2
                AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
               WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
               ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
              [attribute.key,t.category_id,t.subcategory_id],
            );
            if (!definition.rowCount || definition.rows[0].data_type !== attribute.data_type
              || !isValidSystemAttributeValue({
                data_type: definition.rows[0].data_type,
                validation: { ...(definition.rows[0].validation || {}), ...(definition.rows[0].validation_override || {}) },
              }, attribute.value)) {
              await client.query('ROLLBACK');
              return json({ error: `Variant attribute is invalid or not allowed: ${attribute.key}.` }, 400);
            }
            await client.query(
              `INSERT INTO public.marketplace_variant_attribute_values
               (marketplace_product_id,marketplace_variant_id,definition_id,value)
               VALUES($1,$2,$3,$4)
               ON CONFLICT (marketplace_variant_id,definition_id)
               DO UPDATE SET value=EXCLUDED.value,updated_at=now()`,
              [productId,variantId,definition.rows[0].id,JSON.stringify(attribute.value)],
            );
          }
        }
      }
      const missingVariantRequired = await client.query(
        `SELECT v.id, v.sku, d.attribute_key
         FROM public.marketplace_product_variants v
         JOIN public.marketplace_attribute_rules r
           ON r.marketplace_category_id=$2
          AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
          AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_variant_attribute_values av
           ON av.marketplace_variant_id=v.id AND av.definition_id=d.id
         WHERE v.marketplace_product_id=$1 AND v.is_active IS TRUE
           AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (av.id IS NULL OR av.value IS NULL OR av.value='null'::jsonb
             OR av.value='\"\"'::jsonb
             OR (jsonb_typeof(av.value)='string' AND btrim(av.value #>> '{}')=''))`,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingVariantRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'Required variant attributes are missing: ' + missingVariantRequired.rows.map(row => row.sku + ':' + row.attribute_key).join(', ') + '.' }, 400);
      }
    }
    if (Array.isArray(body.attributes)) {
      // Replace only attributes applicable to this product's current taxonomy.
      // Values from other categories remain preserved but are never publicly resolved.
      await client.query(
        `DELETE FROM public.marketplace_product_attribute_values pav
         USING public.product_attribute_definitions d
         WHERE pav.definition_id = d.id
           AND pav.marketplace_product_id = $1
           AND d.scope = 'system'
           AND NOT EXISTS (
             SELECT 1
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=$2
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
               AND r.is_active IS TRUE
               AND r.is_variant_defining IS NOT TRUE
           )`,
        [productId, t.category_id, t.subcategory_id],
      );
    }
    for (const a of p.attributes) {
      const systemDefinition = await client.query(
        "SELECT id,data_type,validation FROM public.product_attribute_definitions WHERE attribute_key=$1 AND scope='system' AND is_active IS TRUE",
        [a.key],
      );
      let definitionId;
      if (systemDefinition.rowCount) {
        const applicableRule = await client.query(
          `SELECT validation_override, is_variant_defining
           FROM public.marketplace_attribute_rules
           WHERE definition_id = $1
             AND marketplace_category_id = $2
             AND (marketplace_subcategory_id IS NULL OR marketplace_subcategory_id = $3)
             AND is_active IS TRUE
           ORDER BY (marketplace_subcategory_id IS NOT NULL) DESC
           LIMIT 1`,
          [systemDefinition.rows[0].id, t.category_id, t.subcategory_id],
        );
        const definition = {
          ...systemDefinition.rows[0],
          validation: {
            ...(systemDefinition.rows[0].validation || {}),
            ...(applicableRule.rows[0]?.validation_override || {}),
          },
        };
        if (!applicableRule.rowCount
          || applicableRule.rows[0].is_variant_defining === true
          || systemDefinition.rows[0].data_type !== a.data_type
          || !isValidSystemAttributeValue(definition, a.value)) {
          await client.query('ROLLBACK');
          return json({ error: `Attribute value is invalid or not allowed for this category: ${a.key}.` }, 400);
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
        await client.query('ROLLBACK');
        return json({ error: `Unknown or inactive marketplace attribute: ${a.key}.` }, 400);
      }
      await client.query(
        'INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) VALUES($1,$2,$3) ON CONFLICT(marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',
        [productId,definitionId,JSON.stringify(a.value)],
      );
    }
    {
      const missingRequired = await client.query(
        `SELECT d.attribute_key
         FROM public.marketplace_attribute_rules r
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_product_attribute_values v
           ON v.definition_id=d.id AND v.marketplace_product_id=$1
         WHERE r.marketplace_category_id=$2
           AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
           AND r.is_active IS TRUE AND r.is_variant_defining IS NOT TRUE AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (v.id IS NULL OR v.value IS NULL OR v.value='null'::jsonb OR v.value='""'::jsonb OR (jsonb_typeof(v.value)='string' AND btrim(v.value #>> '{}')=''))
         ORDER BY r.sort_order
        `,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: `Required product attributes are missing: ${missingRequired.rows.map((row) => row.attribute_key).join(', ')}.` }, 400);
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
    const [variantRows, attributeRows, variantAttributeRows] = await Promise.all([
      client.query(
        'SELECT id, marketplace_product_id, sku, name, price, supplier_cost, options, is_active, sort_order FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 ORDER BY sort_order',
        [productId],
      ),
      client.query(
        `SELECT d.attribute_key, d.label, d.data_type, d.unit, d.validation,
                d.is_required, d.sort_order, d.is_active, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_product_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id IS NULL
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         WHERE v.marketplace_product_id=$1 AND (
           d.scope='marketplace'
           OR EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=$2
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=$3)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS NOT TRUE
           )
         )`,
        [productId,t.category_id,t.subcategory_id],
      ),
      client.query(
        `SELECT v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit,
                d.validation, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_variant_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id=v.marketplace_variant_id
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
         WHERE v.marketplace_product_id=$1 AND d.scope='system'
           AND EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=mp.marketplace_category_id
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS TRUE
           )`,
        [productId],
      ),
    ]);
    await client.query('COMMIT');
    return json({
      product: {
        ...hydrated.rows[0],
        variants: variantRows.rows.map(variant => ({ ...variant, attributes: variantAttributeRows.rows.filter(attribute => attribute.marketplace_variant_id === variant.id).map(({ marketplace_variant_id, ...attribute }) => attribute) })),
        attributes: attributeRows.rows,
      },
    }, update ? 200 : 201);
  } catch(e) { await client.query('ROLLBACK').catch(()=>{}); if(e?.code==='23505') return json({ error:'Product or variant SKU is already in use.' },409); throw e; } finally { client.release(); }
}

async function verifyAttribute(body, admin) {
  const productId = String(body?.product_id || '');
  const variantId = body?.variant_id == null ? null : String(body.variant_id);
  const attributeKey = String(body?.attribute_key || '');
  const decision = body?.decision;
  const evidenceReference = typeof body?.evidence_reference === 'string' ? body.evidence_reference.trim() : '';
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

  if (!uuidPattern.test(productId) || (variantId && !uuidPattern.test(variantId))
    || !/^[a-z][a-z0-9_]{0,79}$/.test(attributeKey)
    || !['verified', 'rejected'].includes(decision)
    || evidenceReference.length < 3 || evidenceReference.length > 2048
    || notes.length > 2000) {
    return json({ error: 'A valid product, attribute, decision and evidence reference are required.' }, 400, {
      'Cache-Control': 'private, no-store',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const product = await client.query(
      'SELECT marketplace_category_id, marketplace_subcategory_id FROM public.marketplace_products WHERE id=$1 FOR UPDATE',
      [productId],
    );
    if (!product.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Product not found.' }, 404, { 'Cache-Control': 'private, no-store' });
    }
    const taxonomy = product.rows[0];
    const definition = await client.query(
      `SELECT d.id, d.validation, r.validation_override, r.is_variant_defining
       FROM public.product_attribute_definitions d
       JOIN public.marketplace_attribute_rules r
         ON r.definition_id=d.id AND r.marketplace_category_id=$2
        AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
        AND r.is_active IS TRUE
       WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
       ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
      [attributeKey, taxonomy.marketplace_category_id, taxonomy.marketplace_subcategory_id],
    );
    if (!definition.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'This attribute is not applicable to the product taxonomy.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const rule = definition.rows[0];
    const validation = { ...(rule.validation || {}), ...(rule.validation_override || {}) };
    if (validation.verifiedOnly !== true) {
      await client.query('ROLLBACK');
      return json({ error: 'Only attributes marked as requiring independent verification can be verified here.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    let valueResult;
    if (variantId) {
      if (rule.is_variant_defining !== true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute belongs to the parent product, not a variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_variant_attribute_values WHERE marketplace_product_id=$1 AND marketplace_variant_id=$2 AND definition_id=$3',
        [productId, variantId, rule.id],
      );
    } else {
      if (rule.is_variant_defining === true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute must be verified against a specific variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_product_attribute_values WHERE marketplace_product_id=$1 AND definition_id=$2',
        [productId, rule.id],
      );
    }
    if (!valueResult.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Enter an attribute value before recording its verification.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const verifierId = uuidPattern.test(String(admin?.id || '')) ? admin.id : null;
    const verifierEmail = typeof admin?.email === 'string' ? admin.email : null;
    const inserted = await client.query(
      `INSERT INTO public.marketplace_attribute_verification_events
       (marketplace_product_id, marketplace_variant_id, definition_id, owner_scope,
        value_snapshot, decision, verifier_id, verifier_email, evidence_reference, notes)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING decision, verifier_id, verifier_email, created_at,
                 evidence_reference, value_snapshot`,
      [productId, variantId, rule.id, variantId ? 'variant' : 'product',
        JSON.stringify(valueResult.rows[0].value), decision, verifierId, verifierEmail,
        evidenceReference, notes || null],
    );
    await client.query('COMMIT');
    return json({ verification: inserted.rows[0] }, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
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
    if (request.method === 'GET') {
      const url = new URL(request.url);
      if (url.searchParams.get('scope') === 'attributes') return await listAttributeDefinitions(request);
      return await list(request);
    }
    if (!['POST','PATCH','DELETE'].includes(request.method)) return json({error:'Method not allowed.'},405,{Allow:'GET, POST, PATCH, DELETE'});
    const auth=await superAdmin(request); if(auth.response) return auth.response;
    let body; try { body=await request.json(); } catch { return json({error:'Malformed JSON.'},400); }
    if(request.method==='DELETE') return await remove(body);
    if (request.method === 'PATCH' && body?.action === 'verify-attribute') {
      return await verifyAttribute(body, auth.admin);
    }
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
 + vals.length);
  }
  const cat = url.searchParams.get('category');
  const sub = url.searchParams.get('subcategory_id');
  if (cat) { vals.push(cat); filters.push('mc.slug = $' + vals.length); }
  if (sub && uuidPattern.test(sub)) { vals.push(sub); filters.push('mp.marketplace_subcategory_id = $' + vals.length); }
  const productColumns = adminScope
    ? 'mp.*'
    : `mp.id, mp.name, mp.public_description AS description, mp.price, mp.image_url,
       mp.marketplace_category_id, mp.marketplace_subcategory_id,
       mp.is_active,
       CASE WHEN mp.is_test_data IS TRUE THEN TRUE ELSE mp.marketplace_visible END AS marketplace_visible,
       mp.sort_order, mp.is_featured, mp.is_recommended, mp.created_at, mp.updated_at`;
  const variantColumns = adminScope
    ? '*'
    : 'id, marketplace_product_id, name, price, is_active, sort_order';

  const result = await pool.query(`
    WITH sales AS (
      SELECT oi.marketplace_product_id,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled'),0)::int AS sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '7 days'),0)::int AS recent_sales_count,
        COALESCE(SUM(oi.quantity) FILTER (WHERE o.payment_status='paid' AND o.status <> 'cancelled' AND o.created_at >= NOW()-INTERVAL '14 days' AND o.created_at < NOW()-INTERVAL '7 days'),0)::int AS previous_sales_count
      FROM public.marketplace_order_items oi
      JOIN public.marketplace_orders o ON o.id=oi.order_id
      WHERE (o.is_test_data IS NOT TRUE AND o.test_batch_id IS NULL) OR (o.is_test_data IS TRUE AND $1::boolean IS TRUE AND o.test_batch_id = $2)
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
  const publicAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, v.value, visibility.show_on_card, visibility.show_in_detail
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d
      ON d.id = v.definition_id
     AND d.scope = 'system'
     AND d.is_active IS TRUE
    JOIN public.marketplace_products mp
      ON mp.id = v.marketplace_product_id
    JOIN LATERAL (
      SELECT r.show_on_card, r.show_in_detail, r.is_variant_defining, r.validation_override
      FROM public.marketplace_attribute_rules r
      WHERE r.definition_id = d.id
        AND r.marketplace_category_id = mp.marketplace_category_id
        AND (r.marketplace_subcategory_id IS NULL
          OR r.marketplace_subcategory_id = mp.marketplace_subcategory_id)
        AND r.is_active IS TRUE
      ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
      LIMIT 1
    ) visibility ON (visibility.show_in_detail IS TRUE OR visibility.show_on_card IS TRUE)
      AND visibility.is_variant_defining IS NOT TRUE
    LEFT JOIN LATERAL (
      SELECT e.decision, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL
        AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC
      LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND (
        COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
        OR (verification.decision='verified' AND verification.value_snapshot=v.value)
      )
  `;
  const adminAttributeSql = `
    SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type,
           d.unit, d.validation, d.is_required, d.sort_order, d.is_active, v.value,
           verification.decision AS verification_decision,
           verification.verifier_id, verification.verifier_email,
           verification.created_at AS verification_created_at,
           verification.evidence_reference, verification.notes AS verification_notes,
           verification.value_snapshot AS verification_value_snapshot
    FROM public.marketplace_product_attribute_values v
    JOIN public.product_attribute_definitions d ON d.id = v.definition_id
    JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
    LEFT JOIN LATERAL (
      SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
             e.evidence_reference, e.notes, e.value_snapshot
      FROM public.marketplace_attribute_verification_events e
      WHERE e.marketplace_product_id=v.marketplace_product_id
        AND e.marketplace_variant_id IS NULL AND e.definition_id=d.id
      ORDER BY e.created_at DESC, e.id DESC LIMIT 1
    ) verification ON TRUE
    WHERE v.marketplace_product_id = ANY($1::uuid[])
      AND d.scope IN ('marketplace', 'system')
      AND (
        d.scope = 'marketplace'
        OR EXISTS (
          SELECT 1 FROM public.marketplace_attribute_rules r
          WHERE r.id = (
              SELECT applicable.id
              FROM public.marketplace_attribute_rules applicable
              WHERE applicable.definition_id=d.id
                AND applicable.marketplace_category_id=mp.marketplace_category_id
                AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                AND applicable.is_active IS TRUE
              ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
              LIMIT 1
            )
            AND r.is_variant_defining IS NOT TRUE
        )
      )
  `;
  const [vr, ar, varr] = await Promise.all([
    pool.query('SELECT ' + variantColumns + ' FROM public.marketplace_product_variants WHERE marketplace_product_id=ANY($1::uuid[])' + (adminScope ? '' : ' AND is_active IS TRUE') + ' ORDER BY sort_order', [ids]),
    pool.query(adminScope ? adminAttributeSql : publicAttributeSql, [ids]),
    pool.query(
      adminScope
        ? `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, d.validation, v.value,
                  verification.decision AS verification_decision,
                  verification.verifier_id, verification.verifier_email,
                  verification.created_at AS verification_created_at,
                  verification.evidence_reference, verification.notes AS verification_notes,
                  verification.value_snapshot AS verification_value_snapshot
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
           LEFT JOIN LATERAL (
             SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                    e.evidence_reference, e.notes, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC LIMIT 1
           ) verification ON TRUE
           JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND d.scope = 'system' AND d.is_active IS TRUE
             AND EXISTS (
               SELECT 1 FROM public.marketplace_attribute_rules r
               WHERE r.id = (
                   SELECT applicable.id
                   FROM public.marketplace_attribute_rules applicable
                   WHERE applicable.definition_id=d.id
                     AND applicable.marketplace_category_id=mp.marketplace_category_id
                     AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                     AND applicable.is_active IS TRUE
                   ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 )
                 AND r.is_variant_defining IS TRUE
             )`
        : `SELECT v.marketplace_product_id, v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit, v.value
           FROM public.marketplace_variant_attribute_values v
           JOIN public.product_attribute_definitions d ON d.id = v.definition_id
             AND d.scope = 'system' AND d.is_active IS TRUE
           JOIN public.marketplace_products mp ON mp.id = v.marketplace_product_id
           JOIN LATERAL (
             SELECT r.show_in_detail, r.validation_override
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=mp.marketplace_category_id
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=mp.marketplace_subcategory_id)
               AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
             ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
             LIMIT 1
           ) visibility ON visibility.show_in_detail IS TRUE
           LEFT JOIN LATERAL (
             SELECT e.decision, e.value_snapshot
             FROM public.marketplace_attribute_verification_events e
             WHERE e.marketplace_product_id=v.marketplace_product_id
               AND e.marketplace_variant_id=v.marketplace_variant_id
               AND e.definition_id=d.id
             ORDER BY e.created_at DESC, e.id DESC
             LIMIT 1
           ) verification ON TRUE
           WHERE v.marketplace_product_id = ANY($1::uuid[])
             AND (
               COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'
               OR (verification.decision='verified' AND verification.value_snapshot=v.value)
             )`,
      [ids],
    )
  ]);
  const vm = new Map(), am = new Map(), vam = new Map();
  for (const v of vr.rows) { const a=vm.get(v.marketplace_product_id)||[]; a.push(v); vm.set(v.marketplace_product_id,a); }
  for (const a of ar.rows) { const b=am.get(a.marketplace_product_id)||[]; b.push(a); am.set(a.marketplace_product_id,b); }
  for (const a of varr.rows) { const b=vam.get(a.marketplace_variant_id)||[]; b.push(a); vam.set(a.marketplace_variant_id,b); }
  return json({ products: result.rows.map(p => {
    const resolvedAttributes = am.get(p.id) || [];
    return {
      ...p,
      variants: (vm.get(p.id) || []).map(variant => ({
        ...variant,
        attributes: (vam.get(variant.id) || []).map(({ marketplace_product_id, marketplace_variant_id, ...attribute }) => attribute),
      })),
      attributes: adminScope
        ? resolvedAttributes
        : resolvedAttributes.filter(attribute => attribute.show_in_detail === true),
      ...(!adminScope ? {
        cardAttributes: resolvedAttributes.filter(attribute => attribute.show_on_card === true),
      } : {}),
    };
  }) }, 200, { 'Cache-Control': adminScope ? 'private, no-store' : 'public, max-age=15, s-maxage=60' });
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
      saved=await client.query('UPDATE public.marketplace_products SET name=$1,sku=$2,description=$3,price=$4,supplier_cost=$5,image_url=$6,marketplace_category_id=$7,marketplace_subcategory_id=$8,is_active=$9,marketplace_visible=$10,sort_order=$11,is_featured=$12,is_recommended=$13,public_description=$14,updated_at=now() WHERE id=$15 RETURNING *',params.concat([p.is_featured,p.is_recommended,p.public_description,body.id]));
      if (!saved.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Product not found.' }, 404); }
    } else saved=await client.query("INSERT INTO public.marketplace_products(name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,is_featured,is_recommended,product_source,public_description) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'platform',$14) RETURNING *",params.concat([p.is_featured,p.is_recommended,p.public_description]));
    const productId=saved.rows[0].id;
    // An omitted variants field means the caller is editing product-level
    // details only. Preserve existing variant IDs and inventory references.
    if (Array.isArray(body.variants)) {
      // Retire omitted variants only after the supplied IDs have been reconciled.
      await client.query(
        'UPDATE public.marketplace_product_variants SET is_active=FALSE, updated_at=now() WHERE marketplace_product_id=$1',
        [productId],
      );
      for (const [i,v] of p.variants.entries()) {
        const variant = v.id && uuidPattern.test(String(v.id))
          ? await client.query(
              `UPDATE public.marketplace_product_variants
               SET sku=$1,name=$2,price=$3,supplier_cost=$4,options=$5,sort_order=$6,is_active=$7,updated_at=now()
               WHERE id=$8 AND marketplace_product_id=$9 RETURNING id`,
              [v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false,v.id,productId],
            )
          : await client.query(
              `INSERT INTO public.marketplace_product_variants
                 (marketplace_product_id,sku,name,price,supplier_cost,options,sort_order,is_active)
               VALUES($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (sku) DO UPDATE SET
                 name=EXCLUDED.name, price=EXCLUDED.price, supplier_cost=EXCLUDED.supplier_cost,
                 options=EXCLUDED.options, sort_order=EXCLUDED.sort_order,
                 is_active=EXCLUDED.is_active, updated_at=now()
               WHERE marketplace_product_variants.marketplace_product_id=EXCLUDED.marketplace_product_id
               RETURNING id`,
              [productId,v.sku.trim().toUpperCase(),typeof v.name==='string'?v.name.trim():'',Number(v.price),v.supplier_cost==null?null:Number(v.supplier_cost),JSON.stringify(v.options),i,v.is_active!==false],
            );
        if (!variant.rowCount) {
          throw Object.assign(new Error('Variant ID or SKU is invalid or belongs to another product.'), { code: '23505' });
        }
        const variantId = variant.rows[0].id;
        if (Array.isArray(v.attributes)) {
          // Replace only editable values. Verified-only values and their audit
          // snapshots remain intact until the dedicated verification workflow changes them.
          await client.query(
            `DELETE FROM public.marketplace_variant_attribute_values av
             USING public.product_attribute_definitions d
             WHERE av.definition_id=d.id AND av.marketplace_variant_id=$1
               AND NOT EXISTS (
                 SELECT 1
                 FROM LATERAL (
                   SELECT r.is_variant_defining, r.validation_override
                   FROM public.marketplace_attribute_rules r
                   WHERE r.definition_id=d.id
                     AND r.marketplace_category_id=$2
                     AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                     AND r.is_active IS TRUE
                   ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC
                   LIMIT 1
                 ) applicable
                 WHERE applicable.is_variant_defining IS TRUE
                   AND COALESCE((d.validation || applicable.validation_override)->>'verifiedOnly','false') = 'true'
               )`,
            [variantId,t.category_id,t.subcategory_id],
          );
          for (const attribute of v.attributes) {
            const definition = await client.query(
              `SELECT d.id, d.data_type, d.validation, r.validation_override
               FROM public.product_attribute_definitions d
               JOIN public.marketplace_attribute_rules r
                 ON r.definition_id=d.id AND r.marketplace_category_id=$2
                AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
                AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
               WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
               ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
              [attribute.key,t.category_id,t.subcategory_id],
            );
            if (!definition.rowCount || definition.rows[0].data_type !== attribute.data_type
              || !isValidSystemAttributeValue({
                data_type: definition.rows[0].data_type,
                validation: { ...(definition.rows[0].validation || {}), ...(definition.rows[0].validation_override || {}) },
              }, attribute.value)) {
              await client.query('ROLLBACK');
              return json({ error: `Variant attribute is invalid or not allowed: ${attribute.key}.` }, 400);
            }
            await client.query(
              `INSERT INTO public.marketplace_variant_attribute_values
               (marketplace_product_id,marketplace_variant_id,definition_id,value)
               VALUES($1,$2,$3,$4)
               ON CONFLICT (marketplace_variant_id,definition_id)
               DO UPDATE SET value=EXCLUDED.value,updated_at=now()`,
              [productId,variantId,definition.rows[0].id,JSON.stringify(attribute.value)],
            );
          }
        }
      }
      const missingVariantRequired = await client.query(
        `SELECT v.id, v.sku, d.attribute_key
         FROM public.marketplace_product_variants v
         JOIN public.marketplace_attribute_rules r
           ON r.marketplace_category_id=$2
          AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
          AND r.is_active IS TRUE AND r.is_variant_defining IS TRUE
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_variant_attribute_values av
           ON av.marketplace_variant_id=v.id AND av.definition_id=d.id
         WHERE v.marketplace_product_id=$1 AND v.is_active IS TRUE
           AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (av.id IS NULL OR av.value IS NULL OR av.value='null'::jsonb
             OR av.value='\"\"'::jsonb
             OR (jsonb_typeof(av.value)='string' AND btrim(av.value #>> '{}')=''))`,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingVariantRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'Required variant attributes are missing: ' + missingVariantRequired.rows.map(row => row.sku + ':' + row.attribute_key).join(', ') + '.' }, 400);
      }
    }
    if (Array.isArray(body.attributes)) {
      // Replace only attributes applicable to this product's current taxonomy.
      // Values from other categories remain preserved but are never publicly resolved.
      await client.query(
        `DELETE FROM public.marketplace_product_attribute_values pav
         USING public.product_attribute_definitions d
         WHERE pav.definition_id = d.id
           AND pav.marketplace_product_id = $1
           AND d.scope = 'system'
           AND NOT EXISTS (
             SELECT 1
             FROM public.marketplace_attribute_rules r
             WHERE r.definition_id=d.id
               AND r.marketplace_category_id=$2
               AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
               AND r.is_active IS TRUE
               AND r.is_variant_defining IS NOT TRUE
           )`,
        [productId, t.category_id, t.subcategory_id],
      );
    }
    for (const a of p.attributes) {
      const systemDefinition = await client.query(
        "SELECT id,data_type,validation FROM public.product_attribute_definitions WHERE attribute_key=$1 AND scope='system' AND is_active IS TRUE",
        [a.key],
      );
      let definitionId;
      if (systemDefinition.rowCount) {
        const applicableRule = await client.query(
          `SELECT validation_override, is_variant_defining
           FROM public.marketplace_attribute_rules
           WHERE definition_id = $1
             AND marketplace_category_id = $2
             AND (marketplace_subcategory_id IS NULL OR marketplace_subcategory_id = $3)
             AND is_active IS TRUE
           ORDER BY (marketplace_subcategory_id IS NOT NULL) DESC
           LIMIT 1`,
          [systemDefinition.rows[0].id, t.category_id, t.subcategory_id],
        );
        const definition = {
          ...systemDefinition.rows[0],
          validation: {
            ...(systemDefinition.rows[0].validation || {}),
            ...(applicableRule.rows[0]?.validation_override || {}),
          },
        };
        if (!applicableRule.rowCount
          || applicableRule.rows[0].is_variant_defining === true
          || systemDefinition.rows[0].data_type !== a.data_type
          || !isValidSystemAttributeValue(definition, a.value)) {
          await client.query('ROLLBACK');
          return json({ error: `Attribute value is invalid or not allowed for this category: ${a.key}.` }, 400);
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
        await client.query('ROLLBACK');
        return json({ error: `Unknown or inactive marketplace attribute: ${a.key}.` }, 400);
      }
      await client.query(
        'INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) VALUES($1,$2,$3) ON CONFLICT(marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',
        [productId,definitionId,JSON.stringify(a.value)],
      );
    }
    {
      const missingRequired = await client.query(
        `SELECT d.attribute_key
         FROM public.marketplace_attribute_rules r
         JOIN public.product_attribute_definitions d ON d.id=r.definition_id
         LEFT JOIN public.marketplace_product_attribute_values v
           ON v.definition_id=d.id AND v.marketplace_product_id=$1
         WHERE r.marketplace_category_id=$2
           AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
           AND r.is_active IS TRUE AND r.is_variant_defining IS NOT TRUE AND (r.is_required IS TRUE OR d.is_required IS TRUE)
           AND COALESCE((d.validation || r.validation_override)->>'verifiedOnly', 'false') <> 'true'
           AND (v.id IS NULL OR v.value IS NULL OR v.value='null'::jsonb OR v.value='""'::jsonb OR (jsonb_typeof(v.value)='string' AND btrim(v.value #>> '{}')=''))
         ORDER BY r.sort_order
        `,
        [productId,t.category_id,t.subcategory_id],
      );
      if (missingRequired.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: `Required product attributes are missing: ${missingRequired.rows.map((row) => row.attribute_key).join(', ')}.` }, 400);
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
    const [variantRows, attributeRows, variantAttributeRows] = await Promise.all([
      client.query(
        'SELECT id, marketplace_product_id, sku, name, price, supplier_cost, options, is_active, sort_order FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 ORDER BY sort_order',
        [productId],
      ),
      client.query(
        `SELECT d.attribute_key, d.label, d.data_type, d.unit, d.validation,
                d.is_required, d.sort_order, d.is_active, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_product_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id IS NULL
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         WHERE v.marketplace_product_id=$1 AND (
           d.scope='marketplace'
           OR EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=$2
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=$3)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS NOT TRUE
           )
         )`,
        [productId,t.category_id,t.subcategory_id],
      ),
      client.query(
        `SELECT v.marketplace_variant_id, d.attribute_key, d.label, d.data_type, d.unit,
                d.validation, v.value,
                verification.decision AS verification_decision,
                verification.verifier_id, verification.verifier_email,
                verification.created_at AS verification_created_at,
                verification.evidence_reference,
                verification.notes AS verification_notes,
                verification.value_snapshot AS verification_value_snapshot
         FROM public.marketplace_variant_attribute_values v
         JOIN public.product_attribute_definitions d ON d.id=v.definition_id
         LEFT JOIN LATERAL (
           SELECT e.decision, e.verifier_id, e.verifier_email, e.created_at,
                  e.evidence_reference, e.notes, e.value_snapshot
           FROM public.marketplace_attribute_verification_events e
           WHERE e.marketplace_product_id=v.marketplace_product_id
             AND e.marketplace_variant_id=v.marketplace_variant_id
             AND e.definition_id=v.definition_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 1
         ) verification ON TRUE
         JOIN public.marketplace_products mp ON mp.id=v.marketplace_product_id
         WHERE v.marketplace_product_id=$1 AND d.scope='system'
           AND EXISTS (
             SELECT 1 FROM public.marketplace_attribute_rules r
             WHERE r.id=(
               SELECT applicable.id
               FROM public.marketplace_attribute_rules applicable
               WHERE applicable.definition_id=d.id
                 AND applicable.marketplace_category_id=mp.marketplace_category_id
                 AND (applicable.marketplace_subcategory_id IS NULL OR applicable.marketplace_subcategory_id=mp.marketplace_subcategory_id)
                 AND applicable.is_active IS TRUE
               ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC
               LIMIT 1
             )
             AND r.is_variant_defining IS TRUE
           )`,
        [productId],
      ),
    ]);
    await client.query('COMMIT');
    return json({
      product: {
        ...hydrated.rows[0],
        variants: variantRows.rows.map(variant => ({ ...variant, attributes: variantAttributeRows.rows.filter(attribute => attribute.marketplace_variant_id === variant.id).map(({ marketplace_variant_id, ...attribute }) => attribute) })),
        attributes: attributeRows.rows,
      },
    }, update ? 200 : 201);
  } catch(e) { await client.query('ROLLBACK').catch(()=>{}); if(e?.code==='23505') return json({ error:'Product or variant SKU is already in use.' },409); throw e; } finally { client.release(); }
}

async function verifyAttribute(body, admin) {
  const productId = String(body?.product_id || '');
  const variantId = body?.variant_id == null ? null : String(body.variant_id);
  const attributeKey = String(body?.attribute_key || '');
  const decision = body?.decision;
  const evidenceReference = typeof body?.evidence_reference === 'string' ? body.evidence_reference.trim() : '';
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

  if (!uuidPattern.test(productId) || (variantId && !uuidPattern.test(variantId))
    || !/^[a-z][a-z0-9_]{0,79}$/.test(attributeKey)
    || !['verified', 'rejected'].includes(decision)
    || evidenceReference.length < 3 || evidenceReference.length > 2048
    || notes.length > 2000) {
    return json({ error: 'A valid product, attribute, decision and evidence reference are required.' }, 400, {
      'Cache-Control': 'private, no-store',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const product = await client.query(
      'SELECT marketplace_category_id, marketplace_subcategory_id FROM public.marketplace_products WHERE id=$1 FOR UPDATE',
      [productId],
    );
    if (!product.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Product not found.' }, 404, { 'Cache-Control': 'private, no-store' });
    }
    const taxonomy = product.rows[0];
    const definition = await client.query(
      `SELECT d.id, d.validation, r.validation_override, r.is_variant_defining
       FROM public.product_attribute_definitions d
       JOIN public.marketplace_attribute_rules r
         ON r.definition_id=d.id AND r.marketplace_category_id=$2
        AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id=$3)
        AND r.is_active IS TRUE
       WHERE d.attribute_key=$1 AND d.scope='system' AND d.is_active IS TRUE
       ORDER BY (r.marketplace_subcategory_id IS NOT NULL) DESC LIMIT 1`,
      [attributeKey, taxonomy.marketplace_category_id, taxonomy.marketplace_subcategory_id],
    );
    if (!definition.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'This attribute is not applicable to the product taxonomy.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const rule = definition.rows[0];
    const validation = { ...(rule.validation || {}), ...(rule.validation_override || {}) };
    if (validation.verifiedOnly !== true) {
      await client.query('ROLLBACK');
      return json({ error: 'Only attributes marked as requiring independent verification can be verified here.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    let valueResult;
    if (variantId) {
      if (rule.is_variant_defining !== true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute belongs to the parent product, not a variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_variant_attribute_values WHERE marketplace_product_id=$1 AND marketplace_variant_id=$2 AND definition_id=$3',
        [productId, variantId, rule.id],
      );
    } else {
      if (rule.is_variant_defining === true) {
        await client.query('ROLLBACK');
        return json({ error: 'This attribute must be verified against a specific variant.' }, 400, {
          'Cache-Control': 'private, no-store',
        });
      }
      valueResult = await client.query(
        'SELECT value FROM public.marketplace_product_attribute_values WHERE marketplace_product_id=$1 AND definition_id=$2',
        [productId, rule.id],
      );
    }
    if (!valueResult.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Enter an attribute value before recording its verification.' }, 400, {
        'Cache-Control': 'private, no-store',
      });
    }
    const verifierId = uuidPattern.test(String(admin?.id || '')) ? admin.id : null;
    const verifierEmail = typeof admin?.email === 'string' ? admin.email : null;
    const inserted = await client.query(
      `INSERT INTO public.marketplace_attribute_verification_events
       (marketplace_product_id, marketplace_variant_id, definition_id, owner_scope,
        value_snapshot, decision, verifier_id, verifier_email, evidence_reference, notes)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING decision, verifier_id, verifier_email, created_at,
                 evidence_reference, value_snapshot`,
      [productId, variantId, rule.id, variantId ? 'variant' : 'product',
        JSON.stringify(valueResult.rows[0].value), decision, verifierId, verifierEmail,
        evidenceReference, notes || null],
    );
    await client.query('COMMIT');
    return json({ verification: inserted.rows[0] }, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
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
    if (request.method === 'GET') {
      const url = new URL(request.url);
      if (url.searchParams.get('scope') === 'attributes') return await listAttributeDefinitions(request);
      return await list(request);
    }
    if (!['POST','PATCH','DELETE'].includes(request.method)) return json({error:'Method not allowed.'},405,{Allow:'GET, POST, PATCH, DELETE'});
    const auth=await superAdmin(request); if(auth.response) return auth.response;
    let body; try { body=await request.json(); } catch { return json({error:'Malformed JSON.'},400); }
    if(request.method==='DELETE') return await remove(body);
    if (request.method === 'PATCH' && body?.action === 'verify-attribute') {
      return await verifyAttribute(body, auth.admin);
    }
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
