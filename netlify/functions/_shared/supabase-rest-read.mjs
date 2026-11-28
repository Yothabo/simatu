const API_TIMEOUT_MS = 12000;
const TABLE_PATTERN = /^[a-z_][a-z0-9_]*$/;

/**
 * Server-only Supabase Data API reader.
 * Uses the service-role key exclusively inside Netlify Functions. Callers must
 * apply explicit visibility filters because this key bypasses RLS.
 */
export async function supabaseRestGet(table, query = {}) {
  if (!TABLE_PATTERN.test(table)) {
    throw new Error('Invalid Supabase REST table name.');
  }

  let baseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  while (baseUrl.endsWith('/')) baseUrl = baseUrl.slice(0, -1);
  const apiKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!baseUrl || !apiKey) {
    throw new Error('Supabase Data API configuration is missing.');
  }

  let base;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new Error('Supabase URL is invalid.');
  }
  if (base.protocol !== 'https:' && base.hostname !== 'localhost' && base.hostname !== '127.0.0.1') {
    throw new Error('Supabase Data API must use HTTPS.');
  }

  const url = new URL(`${baseUrl}/rest/v1/${table}`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        apikey: apiKey,
        ...(apiKey.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${apiKey}` }),
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      let details = '';
      try {
        const body = await response.json();
        details = body?.code || body?.message || body?.details || '';
      } catch {
        details = '';
      }
      const error = new Error(`Supabase Data API returned HTTP ${response.status}${details ? ` (${details})` : ''}`);
      error.status = response.status;
      throw error;
    }
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Supabase Data API returned an unexpected response.');
    return data;
  } finally {
    clearTimeout(timeout);
  }
}
