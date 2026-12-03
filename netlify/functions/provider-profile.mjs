import { Pool } from 'pg';
import { requireAdmin } from './_shared/auth.mjs';
import { marketplaceDbSsl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({
  connectionString: process.env.SUPABASE_DB_URL,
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
const editableFields = [
  'display_name',
  'short_description',
  'description',
  'logo_url',
  'cover_url',
  'contact_email',
  'contact_phone',
  'website_url',
  'public_contact_enabled',
];

function resolveStore(admin, request) {
  if (admin.role === 'store_admin') return admin.store_id;
  const storeId = new URL(request.url).searchParams.get('storeId') || '';
  return uuidPattern.test(storeId) ? storeId : null;
}

export default async function handler(request) {
  if (!['GET', 'PATCH'].includes(request.method)) {
    return json({ error: 'Method not allowed.' }, 405);
  }

  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[provider-profile] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);

  const storeId = resolveStore(admin, request);
  if (!storeId) return json({ error: 'A valid provider store is required.' }, 400);

  try {
    const store = await pool.query(
      'SELECT id, name, slug, is_active FROM public.stores WHERE id = $1 LIMIT 1',
      [storeId],
    );
    if (!store.rowCount || store.rows[0].is_active !== true) {
      return json({ error: 'Provider storefront not found or inactive.' }, 404);
    }

    if (request.method === 'GET') {
      const result = await pool.query(
        `SELECT store_id, display_name, short_description, description,
                logo_url, cover_url, contact_email, contact_phone, website_url,
                public_contact_enabled, profile_status, created_at, updated_at
         FROM public.store_provider_profiles
         WHERE store_id = $1
         LIMIT 1`,
        [storeId],
      );
      return json({ profile: result.rows[0] || null, store: store.rows[0] });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json({ error: 'A valid profile object is required.' }, 400);
    }

    const fields = editableFields.filter((field) => Object.hasOwn(body, field));
    if (!fields.length) return json({ error: 'No editable profile fields were supplied.' }, 400);

    if (Object.hasOwn(body, 'public_contact_enabled') && typeof body.public_contact_enabled !== 'boolean') {
      return json({ error: 'public_contact_enabled must be a boolean.' }, 400);
    }

    const values = fields.map((field) => body[field]);
    const assignments = fields.map((field, index) => `${field} = $${index + 2}`);
    const result = await pool.query(
      `UPDATE public.store_provider_profiles
       SET ${assignments.join(', ')}, updated_at = NOW()
       WHERE store_id = $1
       RETURNING store_id, display_name, short_description, description,
                 logo_url, cover_url, contact_email, contact_phone, website_url,
                 public_contact_enabled, profile_status, created_at, updated_at`,
      [storeId, ...values],
    );

    if (!result.rowCount) return json({ error: 'Provider profile has not been initialized.' }, 409);
    return json({ profile: result.rows[0] });
  } catch (error) {
    if (error?.code === '23514') return json({ error: 'One or more profile fields are invalid.' }, 400);
    console.error('[provider-profile] request failed', error?.code || error?.message);
    return json({ error: 'Provider profile is temporarily unavailable.' }, 500);
  }
}
