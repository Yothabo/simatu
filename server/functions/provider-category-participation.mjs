import { Pool } from 'pg';
import { canViewMarketplaceTestFixtures } from './_shared/marketplace-test-fixtures.mjs';

import { requireAdmin } from './_shared/auth.mjs';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 2,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function handler(request) {
  if (!['GET', 'POST'].includes(request.method)) {
    return json({ error: 'Method not allowed.' }, 405);
  }

  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[provider-category-participation] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);

  const requestedStoreId = new URL(request.url).searchParams.get('storeId');
  if (admin.role === 'store_admin' && requestedStoreId && requestedStoreId !== admin.store_id) {
    return json({ error: 'You cannot access another provider storefront.' }, 403);
  }

  const storeId = admin.role === 'store_admin'
    ? admin.store_id
    : requestedStoreId;
  if (!storeId || !uuidPattern.test(storeId)) {
    return json({ error: 'A valid provider store is required.' }, 400);
  }

  if (request.method === 'GET') {
    try {
      const result = await pool.query(
        `SELECT smc.marketplace_category_id, mc.name, mc.slug, mc.description,
                mc.audience_policy, smc.is_primary, smc.participation_status,
                smc.requested_at, smc.reviewed_at, smc.review_note
         FROM public.store_marketplace_categories smc
         JOIN public.marketplace_categories mc
           ON mc.id = smc.marketplace_category_id
         WHERE smc.store_id = $1
           AND ($2::boolean IS TRUE OR COALESCE(smc.review_note, '') NOT LIKE 'TEST FIXTURE ONLY:%')
         ORDER BY smc.requested_at DESC, mc.sort_order, mc.name`,
        [storeId, canViewMarketplaceTestFixtures()],
      );
      return json({ participation: result.rows });
    } catch (error) {
      console.error('[provider-category-participation] listing failed', error?.code || error?.message);
      return json({ error: 'Provider category participation is temporarily unavailable.' }, 500);
    }
  }

  if (admin.role !== 'store_admin') {
    return json({ error: 'Only a provider administrator may request category participation.' }, 403);
  }

  const body = await request.json().catch(() => null);
  const categoryId = typeof body?.categoryId === 'string' ? body.categoryId : '';
  if (!uuidPattern.test(categoryId)) return json({ error: 'A valid categoryId is required.' }, 400);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const category = await client.query(
      `SELECT id FROM public.marketplace_categories
       WHERE id = $1 AND is_active IS TRUE
         AND publication_status = 'published'
         AND audience_policy = 'general'
       FOR SHARE`,
      [categoryId],
    );
    if (!category.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Category is unavailable for provider participation.' }, 404);
    }

    const existing = await client.query(
      `SELECT participation_status FROM public.store_marketplace_categories
       WHERE store_id = $1 AND marketplace_category_id = $2
       FOR UPDATE`,
      [storeId, categoryId],
    );

    if (existing.rowCount && existing.rows[0].participation_status !== 'rejected') {
      await client.query('ROLLBACK');
      return json({
        error: existing.rows[0].participation_status === 'approved'
          ? 'This provider is already approved for the category.'
          : 'A participation request already exists or this category is restricted.',
      }, 409);
    }

    if (existing.rowCount) {
      await client.query(
        `UPDATE public.store_marketplace_categories
         SET participation_status = 'requested',
             requested_at = NOW(),
             reviewed_at = NULL,
             reviewed_by = NULL,
             review_note = NULL
         WHERE store_id = $1 AND marketplace_category_id = $2`,
        [storeId, categoryId],
      );
    } else {
      await client.query(
        `INSERT INTO public.store_marketplace_categories
           (store_id, marketplace_category_id, participation_status, requested_at, is_primary)
         VALUES ($1, $2, 'requested', NOW(), FALSE)`,
        [storeId, categoryId],
      );
    }

    await client.query('COMMIT');
    return json({ status: 'requested', categoryId }, 202);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[provider-category-participation] request failed', error?.code || error?.message);
    return json({ error: 'Unable to submit provider category request.' }, 500);
  } finally {
    client.release();
  }
}
