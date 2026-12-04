import { Pool } from 'pg';
import { requireAdmin } from './_shared/auth.mjs';
import { marketplaceDbSsl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({ connectionString: process.env.SUPABASE_DB_URL, ssl: marketplaceDbSsl(), max: 2, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const fail = (message, status = 400) => json({ error: message }, status);

async function authorize(request) {
  const admin = await requireAdmin(request, pool);
  if (!admin) return { response: fail('Authentication required.', 401) };
  if (admin.role !== 'super_admin') return { response: fail('Super Admin access required.', 403) };
  return { admin };
}

async function list() {
  const result = await pool.query(`
    SELECT b.id, b.marketplace_product_id, p.name AS product_name, p.sku AS product_sku,
      b.marketplace_variant_id, v.name AS variant_name, v.sku AS variant_sku,
      b.on_hand_quantity, b.reserved_quantity,
      (b.on_hand_quantity - b.reserved_quantity) AS available_quantity,
      b.is_initialized, b.updated_at
    FROM public.marketplace_inventory_balances b
    JOIN public.marketplace_products p ON p.id = b.marketplace_product_id
    LEFT JOIN public.marketplace_product_variants v ON v.id = b.marketplace_variant_id
    ORDER BY p.name, v.sort_order NULLS FIRST
  `);
  const movements = await pool.query(`
    SELECT m.*, p.name AS product_name, p.sku AS product_sku,
      v.name AS variant_name, v.sku AS variant_sku
    FROM public.marketplace_inventory_movements m
    JOIN public.marketplace_products p ON p.id = m.marketplace_product_id
    LEFT JOIN public.marketplace_product_variants v ON v.id = m.marketplace_variant_id
    ORDER BY m.created_at DESC LIMIT 100
  `);
  return json({ inventory: result.rows, movements: movements.rows });
}

async function recordMovement(request, body, admin) {
  const productId = String(body?.product_id || '');
  const variantId = body?.variant_id == null || body.variant_id === '' ? null : String(body.variant_id);
  const action = String(body?.action || '');
  const quantity = Number(body?.quantity);
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
  const actions = ['opening-stock', 'replenishment', 'adjustment-increase', 'adjustment-decrease'];
  if (!uuidPattern.test(productId) || (variantId && !uuidPattern.test(variantId))) return fail('A valid product and variant ID are required.');
  if (!actions.includes(action)) return fail('Unsupported stock action.');
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000000) return fail('Quantity must be a positive whole number.');
  if (action !== 'opening-stock' && (reason.length < 3 || reason.length > 500)) return fail('A reason between 3 and 500 characters is required.');
  const delta = action === 'adjustment-decrease' ? -quantity : quantity;
  const movementType = action === 'opening-stock' ? 'opening_stock' : action.replaceAll('-', '_');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const product = await client.query('SELECT id FROM public.marketplace_products WHERE id=$1 FOR UPDATE', [productId]);
    if (!product.rowCount) { await client.query('ROLLBACK'); return fail('Product not found.', 404); }
    if (variantId) {
      const variant = await client.query('SELECT id FROM public.marketplace_product_variants WHERE id=$1 AND marketplace_product_id=$2 AND is_active IS TRUE FOR UPDATE', [variantId, productId]);
      if (!variant.rowCount) { await client.query('ROLLBACK'); return fail('Active variant not found for this product.', 404); }
    } else {
      const variants = await client.query('SELECT 1 FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 AND is_active IS TRUE LIMIT 1', [productId]);
      if (variants.rowCount) { await client.query('ROLLBACK'); return fail('Stock must be recorded against a variant for this product.', 409); }
    }
    await client.query(`
      INSERT INTO public.marketplace_inventory_balances(marketplace_product_id,marketplace_variant_id)
      VALUES($1,$2) ON CONFLICT DO NOTHING
    `, [productId, variantId]);
    const balance = await client.query(`
      SELECT id,on_hand_quantity,reserved_quantity,is_initialized
      FROM public.marketplace_inventory_balances
      WHERE marketplace_product_id=$1 AND marketplace_variant_id IS NOT DISTINCT FROM $2::uuid
      FOR UPDATE
    `, [productId, variantId]);
    const current = balance.rows[0];
    if (action === 'opening-stock' && current.is_initialized) {
      await client.query('ROLLBACK'); return fail('Opening stock has already been recorded.', 409);
    }
    if (action !== 'opening-stock' && !current.is_initialized) {
      await client.query('ROLLBACK'); return fail('Record opening stock before other stock movements.', 409);
    }
    const nextOnHand = current.on_hand_quantity + delta;
    if (nextOnHand < current.reserved_quantity) {
      await client.query('ROLLBACK'); return fail('Stock cannot be reduced below the reserved quantity.', 409);
    }
    if (nextOnHand > 2147483647) {
      await client.query('ROLLBACK'); return fail('Stock exceeds the supported maximum.', 409);
    }
    await client.query(`
      UPDATE public.marketplace_inventory_balances
      SET on_hand_quantity=$1,is_initialized=TRUE,updated_at=NOW()
      WHERE id=$2
    `, [nextOnHand, current.id]);
    const movement = await client.query(`
      INSERT INTO public.marketplace_inventory_movements(
        marketplace_product_id,marketplace_variant_id,movement_type,
        quantity_delta,reserved_delta,source_type,reason,actor_id,actor_email
      ) VALUES($1,$2,$3,$4,0,'admin',$5,$6,$7)
      RETURNING id,marketplace_product_id,marketplace_variant_id,movement_type,
        quantity_delta,reserved_delta,reason,created_at
    `, [productId, variantId, movementType, delta, reason || 'Opening stock', admin.id, admin.email || null]);
    await client.query('COMMIT');
    return json({
      success: true, movement: movement.rows[0],
      on_hand_quantity: nextOnHand,
      reserved_quantity: current.reserved_quantity,
      available_quantity: nextOnHand - current.reserved_quantity,
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[marketplace-inventory] movement failed', { code: error?.code || null });
    if (error?.code === '23505') return fail('A stock balance already exists for this product or variant.', 409);
    return fail('Unable to record stock movement.', 500);
  } finally {
    client.release();
  }
}

export default async (request) => {
  try {
    if (!process.env.SUPABASE_DB_URL) return fail('Marketplace inventory service is not configured.', 500);
    if (!['GET', 'POST'].includes(request.method)) return fail('Method not allowed.', 405);
    const auth = await authorize(request);
    if (auth.response) return auth.response;
    if (request.method === 'GET') return await list();
    let body;
    try { body = await request.json(); } catch { return fail('Malformed JSON.'); }
    return await recordMovement(request, body, auth.admin);
  } catch (error) {
    console.error('[marketplace-inventory] handler failed', { code: error?.code || null });
    return fail('Marketplace inventory service unavailable.', 500);
  }
};
