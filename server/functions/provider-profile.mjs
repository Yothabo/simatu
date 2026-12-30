import { Pool } from 'pg';
import { requireAdmin } from './_shared/auth.mjs';
import { requireVerifiedCustomer } from './_shared/customer-auth.mjs';
import { requireProviderMember } from './_shared/provider-auth.mjs';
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
  if (!['GET', 'PATCH', 'POST'].includes(request.method)) {
    return json({ error: 'Method not allowed.' }, 405);
  }

  const body = ['POST', 'PATCH'].includes(request.method) ? await request.json().catch(() => null) : null;
  if (request.method === 'POST' && body?.action === 'create_provider') {
    const auth = await requireVerifiedCustomer(request);
    if (auth.error) return json({ error: auth.error }, auth.status);
    const providerType = body.providerType === 'business' ? 'business' : body.providerType === 'individual' ? 'individual' : null;
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    const idempotencyKey = request.headers.get('idempotency-key') || body.idempotencyKey || '';
    if (!providerType || displayName.length < 2 || displayName.length > 160
      || idempotencyKey.length < 8 || idempotencyKey.length > 120) {
      return json({ error: 'Provider type, display name and an Idempotency-Key are required.' }, 400);
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query(
        `SELECT p.id, p.provider_type, p.display_name, p.status, m.member_role
         FROM public.providers p
         JOIN public.provider_members m ON m.provider_id = p.id
         WHERE p.onboarding_idempotency_key = $1 AND m.auth_user_id = $2
         LIMIT 1`,
        [idempotencyKey, auth.user.id],
      );
      if (existing.rowCount) {
        await client.query('COMMIT');
        return json({ provider: existing.rows[0], idempotent_replay: true });
      }
      const created = await client.query(
        `INSERT INTO public.providers(provider_type, display_name, status, onboarding_idempotency_key)
         VALUES($1,$2,'draft',$3)
         RETURNING id, provider_type, display_name, status, created_at`,
        [providerType, displayName, idempotencyKey],
      );
      const provider = created.rows[0];
      await client.query(
        `INSERT INTO public.provider_profiles(provider_id, display_name, profile_status)
         VALUES($1,$2,'draft')`,
        [provider.id, displayName],
      );
      await client.query(
        `INSERT INTO public.provider_members(provider_id, auth_user_id, member_role, membership_status, activated_at)
         VALUES($1,$2,'owner','active',NOW())`,
        [provider.id, auth.user.id],
      );
      await client.query('COMMIT');
      return json({ provider: { ...provider, member_role: 'owner' } }, 201);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      console.error('[provider-profile] provider onboarding failed', error?.code || error?.message);
      if (error?.code === '23505') return json({ error: 'This onboarding request has already been used.' }, 409);
      return json({ error: 'Provider onboarding is temporarily unavailable.' }, 500);
    } finally {
      client.release();
    }
  }

  const url = new URL(request.url);
  if (request.method === 'GET' && url.searchParams.get('view') === 'memberships') {
    const auth = await requireVerifiedCustomer(request);
    if (auth.error) return json({ error: auth.error }, auth.status);
    try {
      const memberships = await pool.query(
        `SELECT m.provider_id, m.member_role, m.membership_status,
                p.provider_type, p.display_name, p.status AS provider_status,
                pp.profile_status
         FROM public.provider_members m
         JOIN public.providers p ON p.id = m.provider_id
         LEFT JOIN public.provider_profiles pp ON pp.provider_id = p.id
         WHERE m.auth_user_id = $1
         ORDER BY m.created_at ASC`,
        [auth.user.id],
      );
      return json({ memberships: memberships.rows });
    } catch (error) {
      console.error('[provider-profile] memberships failed', error?.code || error?.message);
      return json({ error: 'Provider memberships are temporarily unavailable.' }, 500);
    }
  }

  if (request.method === 'PATCH' && body?.action === 'update_provider_profile') {
    const auth = await requireProviderMember(request, pool, {
      providerId: String(body.providerId || ''),
      allowedRoles: ['owner', 'admin'],
    });
    if (auth.error) return json({ error: auth.error }, auth.status);
    const allowed = ['display_name', 'short_description', 'description', 'logo_url', 'cover_url',
      'contact_email', 'contact_phone', 'website_url', 'public_contact_enabled'];
    const fields = allowed.filter((field) => Object.hasOwn(body, field));
    if (!fields.length || (Object.hasOwn(body, 'public_contact_enabled') && typeof body.public_contact_enabled !== 'boolean')) {
      return json({ error: 'Valid provider profile fields are required.' }, 400);
    }
    if (Object.hasOwn(body, 'display_name') && (typeof body.display_name !== 'string' || body.display_name.trim().length < 2 || body.display_name.trim().length > 160)) {
      return json({ error: 'display_name must be between 2 and 160 characters.' }, 400);
    }
    for (const field of ['display_name', 'short_description', 'description', 'contact_email', 'contact_phone', 'website_url', 'logo_url', 'cover_url']) {
      if (Object.hasOwn(body, field) && body[field] !== null
        && (typeof body[field] !== 'string' || body[field].length > (field === 'description' ? 10000 : 2000))) {
        return json({ error: field + ' is invalid.' }, 400);
      }
    }
    const values = fields.map((field) => typeof body[field] === 'string' ? body[field].trim() : body[field]);
    const assignments = fields.map((field, index) => `${field} = $ ${index + 2}`.replace('$ ', '
        `UPDATE public.provider_profiles
         SET ${assignments.join(', ')},
             profile_status = CASE WHEN profile_status = 'published' THEN 'pending_review' ELSE profile_status END,
             updated_at = NOW()
         WHERE provider_id = $1 AND profile_status IN ('draft','pending_review','published')
         RETURNING provider_id, display_name, short_description, description,
                   contact_email, contact_phone, website_url, public_contact_enabled, profile_status`,
        [auth.membership.provider_id, ...values],
      );
      if (!result.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'Provider profile not found.' }, 404);
      }
      await client.query(
        `UPDATE public.providers SET status = CASE WHEN status = 'approved' THEN 'pending_review' ELSE status END,
         updated_at = NOW() WHERE id = $1`,
        [auth.membership.provider_id],
      );
      await client.query('COMMIT');
      return json({ profile: result.rows[0] });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      console.error('[provider-profile] canonical profile update failed', error?.code || error?.message);
      return json({ error: 'Provider profile is temporarily unavailable.' }, 500);
    } finally { client.release(); }
  }

  if (request.method === 'POST' && body?.action === 'submit_provider_profile') {
    const auth = await requireProviderMember(request, pool, {
      providerId: String(body.providerId || ''),
      allowedRoles: ['owner', 'admin'],
    });
    if (auth.error) return json({ error: auth.error }, auth.status);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const current = await client.query(
        'SELECT display_name, description, profile_status FROM public.provider_profiles WHERE provider_id = $1 FOR UPDATE',
        [auth.membership.provider_id],
      );
      if (!current.rowCount || !current.rows[0].display_name?.trim() || !current.rows[0].description?.trim()) {
        await client.query('ROLLBACK');
        return json({ error: 'Add a provider name and description before submitting for review.' }, 422);
      }
      if (current.rows[0].profile_status !== 'draft') {
        await client.query('ROLLBACK');
        return json({ error: 'This provider profile is already submitted or is not eligible for submission.' }, 409);
      }
      await client.query(
        "UPDATE public.provider_profiles SET profile_status = 'pending_review', updated_at = NOW() WHERE provider_id = $1",
        [auth.membership.provider_id],
      );
      await client.query(
        "UPDATE public.providers SET status = 'pending_review', updated_at = NOW() WHERE id = $1 AND status = 'draft'",
        [auth.membership.provider_id],
      );
      await client.query('COMMIT');
      return json({ submitted: true, profile_status: 'pending_review' }, 202);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      return json({ error: 'Provider profile submission is temporarily unavailable.' }, 500);
    } finally { client.release(); }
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

      if (request.method === 'POST') {
      if (admin.role !== 'store_admin') {
        return json({ error: 'Only a provider administrator may submit a profile for review.' }, 403);
      }
      if (body?.action !== 'submit') return json({ error: 'Action must be submit.' }, 400);

      const profile = await pool.query(
        `SELECT display_name, short_description, description, profile_status
         FROM public.store_provider_profiles
         WHERE store_id = $1
         FOR UPDATE`,
        [storeId],
      );
      if (!profile.rowCount) return json({ error: 'Provider profile has not been initialized.' }, 404);
      const currentProfile = profile.rows[0];
      if (!currentProfile.display_name?.trim() || !currentProfile.description?.trim()) {
        return json({ error: 'Add a provider name and description before submitting for review.' }, 422);
      }
      if (currentProfile.profile_status !== 'draft') {
        return json({ error: 'This profile is already submitted or is not eligible for submission.' }, 409);
      }
      const submitted = await pool.query(
        `UPDATE public.store_provider_profiles
         SET profile_status = 'pending_review', updated_at = NOW()
         WHERE store_id = $1
         RETURNING store_id, display_name, short_description, description,
                   logo_url, cover_url, contact_email, contact_phone, website_url,
                   public_contact_enabled, profile_status, created_at, updated_at`,
        [storeId],
      );
      return json({ profile: submitted.rows[0] }, 202);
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
       SET ${assignments.join(', ')},
           profile_status = CASE WHEN profile_status = 'published' THEN 'pending_review' ELSE profile_status END,
           updated_at = NOW()
       WHERE store_id = $1
         AND profile_status IN ('draft', 'published')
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
));
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        `UPDATE public.provider_profiles
         SET ${assignments.join(', ')},
             profile_status = CASE WHEN profile_status = 'published' THEN 'pending_review' ELSE profile_status END,
             updated_at = NOW()
         WHERE provider_id = $1 AND profile_status IN ('draft','pending_review','published')
         RETURNING provider_id, display_name, short_description, description,
                   contact_email, contact_phone, website_url, public_contact_enabled, profile_status`,
        [auth.membership.provider_id, ...values],
      );
      if (!result.rowCount) return json({ error: 'Provider profile not found.' }, 404);
      await pool.query(
        `UPDATE public.providers SET status = CASE WHEN status = 'approved' THEN 'pending_review' ELSE status END,
         updated_at = NOW() WHERE id = $1`,
        [auth.membership.provider_id],
      );
      return json({ profile: result.rows[0] });
    } catch (error) {
      console.error('[provider-profile] canonical profile update failed', error?.code || error?.message);
      return json({ error: 'Provider profile is temporarily unavailable.' }, 500);
    }
  }

  if (request.method === 'POST' && body?.action === 'submit_provider_profile') {
    const auth = await requireProviderMember(request, pool, {
      providerId: String(body.providerId || ''),
      allowedRoles: ['owner', 'admin'],
    });
    if (auth.error) return json({ error: auth.error }, auth.status);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const current = await client.query(
        'SELECT display_name, description, profile_status FROM public.provider_profiles WHERE provider_id = $1 FOR UPDATE',
        [auth.membership.provider_id],
      );
      if (!current.rowCount || !current.rows[0].display_name?.trim() || !current.rows[0].description?.trim()) {
        await client.query('ROLLBACK');
        return json({ error: 'Add a provider name and description before submitting for review.' }, 422);
      }
      if (current.rows[0].profile_status !== 'draft') {
        await client.query('ROLLBACK');
        return json({ error: 'This provider profile is already submitted or is not eligible for submission.' }, 409);
      }
      await client.query(
        "UPDATE public.provider_profiles SET profile_status = 'pending_review', updated_at = NOW() WHERE provider_id = $1",
        [auth.membership.provider_id],
      );
      await client.query(
        "UPDATE public.providers SET status = 'pending_review', updated_at = NOW() WHERE id = $1 AND status = 'draft'",
        [auth.membership.provider_id],
      );
      await client.query('COMMIT');
      return json({ submitted: true, profile_status: 'pending_review' }, 202);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      return json({ error: 'Provider profile submission is temporarily unavailable.' }, 500);
    } finally { client.release(); }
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

      if (request.method === 'POST') {
      if (admin.role !== 'store_admin') {
        return json({ error: 'Only a provider administrator may submit a profile for review.' }, 403);
      }
      if (body?.action !== 'submit') return json({ error: 'Action must be submit.' }, 400);

      const profile = await pool.query(
        `SELECT display_name, short_description, description, profile_status
         FROM public.store_provider_profiles
         WHERE store_id = $1
         FOR UPDATE`,
        [storeId],
      );
      if (!profile.rowCount) return json({ error: 'Provider profile has not been initialized.' }, 404);
      const currentProfile = profile.rows[0];
      if (!currentProfile.display_name?.trim() || !currentProfile.description?.trim()) {
        return json({ error: 'Add a provider name and description before submitting for review.' }, 422);
      }
      if (currentProfile.profile_status !== 'draft') {
        return json({ error: 'This profile is already submitted or is not eligible for submission.' }, 409);
      }
      const submitted = await pool.query(
        `UPDATE public.store_provider_profiles
         SET profile_status = 'pending_review', updated_at = NOW()
         WHERE store_id = $1
         RETURNING store_id, display_name, short_description, description,
                   logo_url, cover_url, contact_email, contact_phone, website_url,
                   public_contact_enabled, profile_status, created_at, updated_at`,
        [storeId],
      );
      return json({ profile: submitted.rows[0] }, 202);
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
       SET ${assignments.join(', ')},
           profile_status = CASE WHEN profile_status = 'published' THEN 'pending_review' ELSE profile_status END,
           updated_at = NOW()
       WHERE store_id = $1
         AND profile_status IN ('draft', 'published')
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
