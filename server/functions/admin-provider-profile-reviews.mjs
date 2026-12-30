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
    console.error('[admin-provider-profile-reviews] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (admin.role !== 'super_admin') return json({ error: 'Platform administrator access required.' }, 403);

  if (request.method === 'GET') {
    try {
      const result = await pool.query(
        `SELECT p.store_id, s.name AS provider_name, s.slug AS provider_slug,
                p.display_name, p.short_description, p.description, p.logo_url,
                p.cover_url, p.contact_email, p.contact_phone, p.website_url,
                p.public_contact_enabled, p.profile_status, p.updated_at
         FROM public.store_provider_profiles p
         JOIN public.stores s ON s.id = p.store_id
         WHERE p.profile_status = 'pending_review'
         ORDER BY p.updated_at ASC`,
      );
      const canonical = await pool.query(
        `SELECT p.id AS provider_id, p.provider_type, p.display_name AS provider_name,
                p.status AS provider_status, pp.display_name, pp.short_description,
                pp.description, pp.contact_email, pp.contact_phone, pp.website_url,
                pp.profile_status, pp.updated_at
         FROM public.providers p
         JOIN public.provider_profiles pp ON pp.provider_id = p.id
         WHERE pp.profile_status = 'pending_review'
         ORDER BY pp.updated_at ASC`,
      );
      return json({ profiles: result.rows, canonicalProfiles: canonical.rows });
    } catch (error) {
      console.error('[admin-provider-profile-reviews] queue failed', error?.code || error?.message);
      return json({ error: 'Provider profile review queue is unavailable.' }, 500);
    }
  }

  const body = await request.json().catch(() => null);
  if (typeof body?.providerId === 'string') {
    const providerId = body.providerId;
    const decision = body.decision;
    const note = typeof body.reviewNote === 'string' ? body.reviewNote.trim().slice(0, 1000) : null;
    if (!uuidPattern.test(providerId) || !['published', 'draft', 'suspended', 'retired'].includes(decision)) {
      return json({ error: 'Valid canonical provider review details are required.' }, 400);
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const current = await client.query(
        'SELECT status FROM public.providers WHERE id = $1 FOR UPDATE',
        [providerId],
      );
      const profile = await client.query(
        'SELECT profile_status FROM public.provider_profiles WHERE provider_id = $1 FOR UPDATE',
        [providerId],
      );
      if (!current.rowCount || !profile.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'Canonical provider profile not found.' }, 404);
      }
      if (decision === 'published' && profile.rows[0].profile_status !== 'pending_review') {
        await client.query('ROLLBACK');
        return json({ error: 'Only a submitted profile can be published.' }, 409);
      }
      const providerStatus = decision === 'published' ? 'approved' : decision === 'suspended' ? 'suspended' : decision === 'retired' ? 'retired' : 'draft';
      await client.query(
        'UPDATE public.providers SET status = $1, reviewed_by = $2, reviewed_at = NOW(), review_note = $3, updated_at = NOW() WHERE id = $4',
        [providerStatus, admin.id, note, providerId],
      );
      await client.query(
        'UPDATE public.provider_profiles SET profile_status = $1, updated_at = NOW() WHERE provider_id = $2',
        [decision, providerId],
      );
      await client.query('COMMIT');
      return json({ reviewed: true, provider_id: providerId, provider_status: providerStatus, profile_status: decision });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      console.error('[admin-provider-profile-reviews] canonical decision failed', error?.code || error?.message);
      return json({ error: 'Unable to update canonical provider profile.' }, 500);
    } finally { client.release(); }
  }

  const storeId = typeof body?.storeId === 'string' ? body.storeId : '';
  const decision = body?.decision;
  if (!uuidPattern.test(storeId)) return json({ error: 'A valid storeId is required.' }, 400);
  if (!['published', 'draft', 'suspended', 'retired'].includes(decision)) {
    return json({ error: 'Decision must be published, draft, suspended or retired.' }, 400);
  }

  try {
    const result = await pool.query(
      `UPDATE public.store_provider_profiles
       SET profile_status = $2, updated_at = NOW()
       WHERE store_id = $1
         AND (
           ($2 IN ('published', 'draft') AND profile_status = 'pending_review')
           OR ($2 = 'suspended' AND profile_status = 'published')
           OR ($2 = 'published' AND profile_status = 'suspended')
           OR ($2 = 'retired' AND profile_status <> 'retired')
         )
       RETURNING store_id, display_name, profile_status, updated_at`,
      [storeId, decision],
    );
    if (!result.rowCount) return json({ error: 'Provider profile not found or transition is not permitted.' }, 409);
    return json({ profile: result.rows[0] });
  } catch (error) {
    console.error('[admin-provider-profile-reviews] decision failed', error?.code || error?.message);
    return json({ error: 'Unable to update provider profile status.' }, 500);
  }
}
