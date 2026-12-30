const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function requireProviderMember(request, pool, {
  providerId = null,
  allowedRoles = ['owner', 'admin', 'operations', 'worker', 'assistant'],
} = {}) {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token || token.length > 8192) return { error: 'Authentication required.', status: 401 };

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseKey) return { error: 'Provider authentication is not configured.', status: 503 };

  let response;
  try {
    response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return { error: 'Unable to verify provider authentication.', status: 503 };
  }
  if (!response.ok) return { error: 'Authentication required.', status: 401 };
  const user = await response.json().catch(() => null);
  if (!user?.id || !uuidPattern.test(user.id)) return { error: 'A valid provider identity is required.', status: 401 };
  if (!user.email_confirmed_at && !user.phone_confirmed_at) {
    return { error: 'Verify an email address or phone number before accessing provider operations.', status: 403 };
  }
  if (providerId && !uuidPattern.test(providerId)) return { error: 'A valid providerId is required.', status: 400 };

  const values = [user.id, allowedRoles];
  let providerFilter = '';
  if (providerId) {
    values.push(providerId);
    providerFilter = 'AND m.provider_id = $3';
  }
  const result = await pool.query(
    `SELECT m.id AS membership_id, m.provider_id, m.member_role, m.membership_status,
            p.provider_type, p.status AS provider_status,
            pp.profile_status
     FROM public.provider_members m
     JOIN public.providers p ON p.id = m.provider_id
     LEFT JOIN public.provider_profiles pp ON pp.provider_id = p.id
     WHERE m.auth_user_id = $1
       AND m.membership_status = 'active'
       AND m.member_role = ANY($2::text[])
       ${providerFilter}
     ORDER BY m.created_at ASC
     LIMIT 2`,
    values,
  );
  if (!result.rowCount) return { error: 'An active provider membership is required.', status: 403 };
  if (!providerId && result.rowCount > 1) {
    return { error: 'Select a provider membership before continuing.', status: 409 };
  }
  if (['suspended', 'retired'].includes(result.rows[0].provider_status)) {
    return { error: 'This provider account is suspended or retired.', status: 403 };
  }
  return { user, membership: result.rows[0] };
}
