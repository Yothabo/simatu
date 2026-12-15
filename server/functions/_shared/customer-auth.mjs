export function normalizeCustomerPhone(value) {
  return typeof value === 'string' ? value.replace(/\D/g, '') : '';
}
export async function requireVerifiedCustomer(request) {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token || token.length > 8192) return { error: 'Authentication required.', status: 401 };
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseKey) return { error: 'Customer authentication is not configured.', status: 503 };
  let response;
  try {
    response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return { error: 'Unable to verify customer authentication.', status: 503 };
  }
  if (!response.ok) return { error: 'Authentication required.', status: 401 };
  const user = await response.json().catch(() => null);
  if (!user?.id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(user.id)) {
    return { error: 'A valid customer identity is required.', status: 401 };
  }
  if (!user.phone || !user.phone_confirmed_at) {
    return { error: 'Verify your phone number before activating your customer profile.', status: 403 };
  }
  const phone = normalizeCustomerPhone(user.phone);
  if (phone.length < 7 || phone.length > 15) return { error: 'A verified phone number is required.', status: 403 };
  return { user, phone };
}
