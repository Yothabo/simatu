import { Pool } from 'pg';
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
  if (!['GET', 'PATCH'].includes(request.method)) {
    return json({ error: 'Method not allowed.' }, 405);
  }

  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[admin-provider-category-reviews] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (admin.role !== 'super_admin') return json({ error: 'Platform administrator access required.' }, 403);

  if (request.method === 'GET') {
    try {
      const result = await pool.query(
        `SELECT smc.store_id, s.name AS provider_name, s.slug AS provider_slug,
                smc.marketplace_category_id, mc.name AS category_name, mc.slug AS category_slug,
                smc.participation_status, smc.requested_at, smc.reviewed_at
         FROM public.store_marketplace_categories smc
         JOIN public.stores s ON s.id = smc.store_id
         JOIN public.marketplace_categories mc ON mc.id = smc.marketplace_category_id
         WHERE smc.participation_status = 'requested'
         ORDER BY smc.requested_at ASC`,
      );
      const canonical = await pool.query(
        `SELECT pc.provider_id, p.display_name AS provider_name, p.provider_type,
                pc.category_slug, c.name AS category_name, pc.participation_status,
                pc.requested_at, pc.reviewed_at
         FROM public.provider_service_taxonomy_categories pc
         JOIN public.providers p ON p.id = pc.provider_id
         JOIN public.service_taxonomy_categories c ON c.slug = pc.category_slug
         WHERE pc.participation_status = 'pending'
         ORDER BY pc.requested_at ASC`,
      );
      return json({ requests: result.rows, canonicalRequests: canonical.rows });
    } catch (error) {
      console.error('[admin-provider-category-reviews] queue failed', error?.code || error?.message);
      return json({ error: 'Provider category review queue is unavailable.' }, 500);
    }
  }

  const body = await request.json().catch(() => null);
  if (typeof body?.providerId === 'string' && typeof body?.categorySlug === 'string') {
    const providerId = body.providerId;
    const categorySlug = body.categorySlug;
    const status = body.decision === 'approved' ? 'approved'
      : body.decision === 'rejected' ? 'rejected'
      : body.decision === 'suspended' ? 'suspended' : '';
    const note = typeof body.reviewNote === 'string' ? body.reviewNote.trim() : null;
    if (!uuidPattern.test(providerId) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(categorySlug) || !status
      || (note !== null && note.length > 1000)) {
      return json({ error: 'Valid canonical provider category review details are required.' }, 400);
    }
    try {
      const result = await pool.query(
        `UPDATE public.provider_service_taxonomy_categories
         SET participation_status = $1, reviewed_at = NOW(), reviewed_by = $2, review_note = $3
         WHERE provider_id = $4 AND category_slug = $5
           AND (($1 = 'approved' AND participation_status IN ('pending','suspended'))
             OR ($1 = 'rejected' AND participation_status = 'pending')
             OR ($1 = 'suspended' AND participation_status = 'approved'))
         RETURNING provider_id, category_slug, participation_status, requested_at, reviewed_at, reviewed_by, review_note`,
        [status, admin.id, note, providerId, categorySlug],
      );
      if (!result.rowCount) return json({ error: 'Canonical provider category application not found or transition is not permitted.' }, 409);
      return json({ participation: result.rows[0] });
    } catch (error) {
      console.error('[admin-provider-category-reviews] canonical decision failed', error?.code || error?.message);
      return json({ error: 'Unable to update canonical provider category participation.' }, 500);
    }
  }

  const storeId = typeof body?.storeId === 'string' ? body.storeId : '';
  const categoryId = typeof body?.categoryId === 'string' ? body.categoryId : '';
  const decision = body?.decision;
  const reviewNote = typeof body?.reviewNote === 'string' ? body.reviewNote.trim() : null;

  if (!uuidPattern.test(storeId) || !uuidPattern.test(categoryId)) {
    return json({ error: 'Valid storeId and categoryId UUIDs are required.' }, 400);
  }
  if (!['approved', 'rejected', 'suspended'].includes(decision)) {
    return json({ error: 'Decision must be approved, rejected or suspended.' }, 400);
  }
  if (reviewNote !== null && reviewNote.length > 1000) {
    return json({ error: 'Review note must be 1000 characters or fewer.' }, 400);
  }

  try {
    const result = await pool.query(
      `UPDATE public.store_marketplace_categories
       SET participation_status = $3,
           reviewed_at = NOW(),
           reviewed_by = $4,
           review_note = $5
       WHERE store_id = $1
         AND marketplace_category_id = $2
         AND (
           ($3 = 'approved' AND participation_status IN ('requested', 'suspended'))
           OR ($3 = 'rejected' AND participation_status = 'requested')
           OR ($3 = 'suspended' AND participation_status = 'approved')
         )
       RETURNING store_id, marketplace_category_id, participation_status,
                 requested_at, reviewed_at, reviewed_by, review_note`,
      [storeId, categoryId, decision, admin.id, reviewNote],
    );
    if (!result.rowCount) return json({ error: 'Provider category request not found.' }, 404);
    return json({ participation: result.rows[0] });
  } catch (error) {
    console.error('[admin-provider-category-reviews] decision failed', error?.code || error?.message);
    return json({ error: 'Unable to update provider category participation.' }, 500);
  }
}
