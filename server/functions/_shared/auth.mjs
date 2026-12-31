function getSupabaseSessionId(token) {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;

    const claims = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    );

    const sessionId = claims.session_id;

    return typeof sessionId === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId)
      ? sessionId
      : null;
  } catch {
    return null;
  }
}

export async function requireAdmin(
  request,
  pool,
  { allowSessionBootstrap = false } = {}
) {
  const startedAt = Date.now();
  const requestIdHeader = request.headers.get('x-request-id') || '';
  const flowIdHeader = request.headers.get('x-admin-flow-id') || '';
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const requestId = uuidPattern.test(requestIdHeader)
    ? requestIdHeader
    : globalThis.crypto.randomUUID();
  const flowId = uuidPattern.test(flowIdHeader) ? flowIdHeader : null;
  const stages = {};
  let outcome = 'denied';
  let databaseClient;

  const recordStage = (name, stageStartedAt, details = {}) => {
    const durationMs = Date.now() - stageStartedAt;
    stages[name] = durationMs;
    console.info('[admin-auth-timing]', JSON.stringify({
      requestId, flowId, stage: name, durationMs, ...details,
    }));
  };

  try {
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ')
      ? authorization.slice(7).trim()
      : '';
    if (!token) {
      outcome = 'missing_token';
      return null;
    }

    const supabaseUrl = (
      process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
    ).replace(/\/+$/, '');
    const supabaseKey =
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
      outcome = 'configuration_error';
      throw new Error('Supabase authentication configuration is missing.');
    }

    // Keep remote token validation until the project's signing configuration is verified.
    const authStartedAt = Date.now();
    let response;
    try {
      response = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(8_000),
      });
    } catch (error) {
      const stageOutcome = error?.name === 'TimeoutError'
        ? 'timeout'
        : error?.name === 'AbortError'
          ? 'aborted'
          : 'network_error';
      recordStage('supabase_user_validation', authStartedAt, {
        outcome: stageOutcome,
      });
      outcome = stageOutcome === 'timeout'
        ? 'auth_timeout'
        : stageOutcome === 'aborted'
          ? 'auth_aborted'
          : 'auth_network_error';
      throw error;
    }
    if (!response.ok) {
      recordStage('supabase_user_validation', authStartedAt, { httpStatus: response.status });
      outcome = 'invalid_token';
      return null;
    }

    const user = await response.json();
    recordStage('supabase_user_validation', authStartedAt, {
      httpStatus: response.status,
      outcome: user?.id ? 'valid_user' : 'missing_user',
    });
    if (!user?.id) {
      outcome = 'invalid_user';
      return null;
    }

    const supabaseSessionId = getSupabaseSessionId(token);
    if (!supabaseSessionId) {
      outcome = 'missing_session_claim';
      return null;
    }

    // Separate pool wait time from SQL execution without changing the authorization query.
    const poolAcquireStartedAt = Date.now();
    try {
      databaseClient = await pool.connect();
      recordStage('admin_database_pool_acquire', poolAcquireStartedAt, {
        outcome: 'acquired',
      });
    } catch (error) {
      recordStage('admin_database_pool_acquire', poolAcquireStartedAt, {
        outcome: 'error',
      });
      throw error;
    }

    const adminLookupStartedAt = Date.now();
    let result;
    try {
      result = await databaseClient.query(
        `SELECT
           a.id,
           a.email,
           a.role,
           a.is_active,
           app_session.id AS app_session_id,
           app_session.ended_at AS app_session_ended_at,
           app_session.revoked_at AS app_session_revoked_at
         FROM public.admins a
         LEFT JOIN public.admin_sessions app_session
           ON app_session.supabase_session_id = $2
          AND app_session.admin_id = a.id
         WHERE a.id = $1
           AND a.is_active IS TRUE
           AND a.role = 'super_admin'
         LIMIT 1`,
        [user.id, supabaseSessionId]
      );
    } catch (error) {
      recordStage('admin_database_lookup', adminLookupStartedAt, {
        outcome: 'error',
      });
      throw error;
    }
    recordStage('admin_database_lookup', adminLookupStartedAt, {
      outcome: 'success',
      rowCount: result.rowCount,
      sessionFound: Boolean(result.rows[0]?.app_session_id),
    });

    if (!result.rowCount) {
      outcome = 'admin_not_found_or_inactive';
      return null;
    }

    const admin = result.rows[0];
    if (admin.role !== 'super_admin') {
      outcome = 'invalid_admin_role';
      return null;
    }

    if (!admin.app_session_id) {
      if (!allowSessionBootstrap) {
        outcome = 'application_session_missing';
        return null;
      }
      outcome = 'session_bootstrap_required';
      return {
        ...admin,
        supabase_session_id: supabaseSessionId,
        needs_session_bootstrap: true,
      };
    }

    if (admin.app_session_ended_at || admin.app_session_revoked_at) {
      outcome = admin.app_session_revoked_at ? 'session_revoked' : 'session_ended';
      return null;
    }

    outcome = 'authorized';
    return {
      ...admin,
      supabase_session_id: supabaseSessionId,
      app_session_id: admin.app_session_id,
    };
  } catch (error) {
    if (outcome === 'denied') outcome = 'error';
    throw error;
  } finally {
    databaseClient?.release();
    console.info('[admin-auth-timing]', JSON.stringify({
      requestId,
      flowId,
      stage: 'require_admin_total',
      totalDurationMs: Date.now() - startedAt,
      outcome,
      stages,
      allowSessionBootstrap,
    }));
  }
}

export async function recordAdminSessionHeartbeat(pool, admin) {
  if (!admin?.app_session_id || !admin?.id) return false;
  const result = await pool.query(
    `UPDATE public.admin_sessions
     SET last_seen_at = now()
     WHERE id = $1
       AND admin_id = $2
       AND ended_at IS NULL
       AND revoked_at IS NULL`,
    [admin.app_session_id, admin.id]
  );
  return result.rowCount > 0;
}


/**
 * Resolve an ordinary authenticated Supabase user for provider self-service.
 * The bearer token is validated by Supabase Auth; request-supplied user IDs
 * are never accepted as identity.
 */
export async function requireAuthenticatedUser(request) {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ')
    ? authorization.slice(7).trim()
    : '';
  if (!token) return null;

  const supabaseUrl = (
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
  ).replace(/\\/+$/, '');
  const supabaseKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase authentication configuration is missing.');
  }

  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const user = await response.json();
  return typeof user?.id === 'string' ? { id: user.id, email: user.email || null } : null;
}
