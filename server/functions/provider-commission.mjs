import { Pool } from 'pg';
import { requireProviderMember } from './_shared/provider-auth.mjs';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

let defaultPool;
function getDefaultPool() {
  if (!defaultPool) defaultPool = new Pool({
    connectionString: runtimeDatabaseUrl(),
    ssl: marketplaceDbSsl(),
    max: 2,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
  });
  return defaultPool;
}

const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function handleProviderCommissionRoute(request, databasePool = pool) {
  const url = new URL(request.url);
  const requestedView = url.searchParams.get('view') || '';
  const dedicatedRoute = url.pathname.includes('/provider-commission');
  const view = dedicatedRoute ? (requestedView || 'account') : requestedView.replace(/^commission_/, '');
  if (!dedicatedRoute && !requestedView.startsWith('commission_')) return null;
  if (!['account', 'statements', 'statement'].includes(view)) return null;
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
  const providerId = url.searchParams.get('providerId') || '';
  if (!uuidPattern.test(providerId)) return json({ error: 'A valid providerId is required.' }, 400);

  const auth = await requireProviderMember(request, databasePool, {
    providerId,
    allowedRoles: ['owner', 'admin'],
  });
  if (auth.error) return json({ error: auth.error }, auth.status);

  try {
    if (view === 'account') {
      const result = await databasePool.query(
        `SELECT a.provider_id, a.currency_code, a.available_minor, a.held_minor,
                a.captured_minor, a.version, a.updated_at,
                COALESCE(r.is_reconciled, TRUE) AS is_reconciled,
                COALESCE(c.live_topups_enabled AND c.legal_review_approved, FALSE) AS topups_enabled
         FROM (SELECT $1::uuid AS provider_id) requested
         LEFT JOIN public.provider_commission_accounts a
           ON a.provider_id=requested.provider_id AND a.currency_code='ZAR'
         LEFT JOIN LATERAL public.reconcile_provider_commission_account(requested.provider_id) r ON TRUE
         CROSS JOIN public.provider_commission_controls c
         WHERE c.id=1`,
        [providerId],
      );
      const row = result.rows[0];
      return json({
        account: {
          provider_id: providerId,
          currency_code: row?.currency_code || 'ZAR',
          available_minor: row?.available_minor || 0,
          held_minor: row?.held_minor || 0,
          captured_minor: row?.captured_minor || 0,
          version: row?.version || 0,
          updated_at: row?.updated_at || null,
          is_reconciled: row?.is_reconciled ?? true,
          topups_enabled: row?.topups_enabled === true,
        },
      });
    }

    if (view === 'statements') {
      const result = await pool.query(
        `SELECT id, period_start, period_end, journal_cutoff_at, version, currency_code,
                opening_available_minor, closing_available_minor,
                opening_held_minor, closing_held_minor, booking_count,
                gross_service_value_minor, commission_captured_minor,
                commission_held_minor, commission_released_minor,
                verified_topups_minor, high_level_allocations, issued_at
         FROM public.provider_commission_statements
         WHERE provider_id=$1
         ORDER BY period_start DESC, version DESC
         LIMIT 24`,
        [providerId],
      );
      return json({ statements: result.rows });
    }

    if (view === 'statement') {
      const statementId = url.searchParams.get('statementId') || '';
      if (!uuidPattern.test(statementId)) return json({ error: 'A valid statementId is required.' }, 400);
      const statement = await pool.query(
        `SELECT id, period_start, period_end, journal_cutoff_at, version, supersedes_statement_id,
                currency_code, opening_available_minor, closing_available_minor,
                opening_held_minor, closing_held_minor, booking_count,
                gross_service_value_minor, commission_captured_minor,
                commission_held_minor, commission_released_minor,
                verified_topups_minor, high_level_allocations, issued_at
         FROM public.provider_commission_statements
         WHERE id=$1 AND provider_id=$2`,
        [statementId, providerId],
      );
      if (!statement.rowCount) return json({ error: 'Statement not found.' }, 404);
      const lines = await pool.query(
        `SELECT line_type, source_id, description, amount_minor, details, created_at
         FROM public.provider_commission_statement_lines
         WHERE statement_id=$1
         ORDER BY created_at, id`,
        [statementId],
      );
      return json({ statement: statement.rows[0], lines: lines.rows });
    }

    return json({ error: 'Unsupported provider commission view.' }, 400);
  } catch (error) {
    console.error('[provider-commission] request failed', error?.code || error?.message);
    return json({ error: 'Unable to load provider commission records.' }, 500);
  }
}

export default async function handler(request) {
  return handleProviderCommissionRoute(request, getDefaultPool());
}
