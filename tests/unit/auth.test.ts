import { afterEach, describe, expect, it, vi } from 'vitest';
import { canAccessStore, recordAdminSessionHeartbeat, requireAdmin } from '../../netlify/functions/_shared/auth.mjs';

const adminId = '123e4567-e89b-42d3-a456-426614174000';
const sessionId = '223e4567-e89b-42d3-a456-426614174000';
const appSessionId = '323e4567-e89b-42d3-a456-426614174000';

function makeToken(claims: Record<string, unknown> = { session_id: sessionId }) {
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `header.${payload}.signature`;
}

function makeRequest(token = makeToken()) {
  return new Request('https://example.test', {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

function makePool(...responses: unknown[]) {
  const query = vi.fn();

  for (const response of responses) {
    query.mockResolvedValueOnce(response);
  }

  const client = { query, release: vi.fn() };
  return {
    query,
    connect: vi.fn().mockResolvedValue(client),
    client,
  };
}

function supabaseUserResponse(ok = true, user: unknown = { id: adminId }) {
  return {
    ok,
    json: vi.fn().mockResolvedValue(user),
  };
}

const activeSuperAdmin = {
  id: adminId,
  email: 'admin@example.com',
  role: 'super_admin',
  store_id: null,
  is_active: true,
  store_slug: null,
  store_is_active: null,
};

const activeStoreAdmin = {
  id: adminId,
  email: 'store@example.com',
  role: 'store_admin',
  store_id: 'store-y',
  is_active: true,
  store_slug: 'yotaabo',
  store_is_active: true,
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('requireAdmin: bearer token handling', () => {
  it('rejects a missing bearer token without calling Supabase', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await requireAdmin(makeRequest(''), makePool());

    expect(result).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a malformed authorization scheme', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const request = new Request('https://example.test', {
      headers: { authorization: 'Basic abc123' },
    });

    const result = await requireAdmin(request, makePool());

    expect(result).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a token with an empty payload segment', async () => {
    const fetchMock = vi.fn().mockResolvedValue(supabaseUserResponse());
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'test-key');

    const result = await requireAdmin(
      makeRequest('header..signature'),
      makePool(),
    );

    expect(result).toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('rejects a token with a malformed JSON payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue(supabaseUserResponse());
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'test-key');

    const malformedToken =
      `header.${Buffer.from('{').toString('base64url')}.signature`;

    const result = await requireAdmin(
      makeRequest(malformedToken),
      makePool(),
    );

    expect(result).toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('rejects a token without a session_id claim', async () => {
    const fetchMock = vi.fn().mockResolvedValue(supabaseUserResponse());
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'test-key');

    const result = await requireAdmin(
      makeRequest(makeToken({ sub: adminId })),
      makePool(),
    );

    expect(result).toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('rejects malformed session IDs', async () => {
    const fetchMock = vi.fn().mockResolvedValue(supabaseUserResponse());
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'test-key');

    const result = await requireAdmin(
      makeRequest(makeToken({ session_id: 'not-a-uuid' })),
      makePool(),
    );

    expect(result).toBeNull();
  });

  it('rejects tokens that Supabase does not validate', async () => {
    const fetchMock = vi.fn().mockResolvedValue(supabaseUserResponse(false));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'test-key');

    const result = await requireAdmin(makeRequest(), makePool());

    expect(result).toBeNull();
  });

  it.each([
    { errorName: 'TimeoutError', stageOutcome: 'timeout', authOutcome: 'auth_timeout' },
    { errorName: 'TypeError', stageOutcome: 'network_error', authOutcome: 'auth_network_error' },
  ])('records Supabase validation $stageOutcome timing without changing rejection behavior', async ({
    errorName,
    stageOutcome,
    authOutcome,
  }) => {
    const fetchError = new Error('upstream request failed');
    fetchError.name = errorName;
    const fetchMock = vi.fn().mockRejectedValue(fetchError);
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'test-key');
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

    await expect(requireAdmin(makeRequest(), makePool())).rejects.toBe(fetchError);

    const timingRecords = infoSpy.mock.calls
      .filter(([, payload]) => typeof payload === 'string')
      .map(([, payload]) => JSON.parse(payload));
    const validationStage = timingRecords.find(
      record => record.stage === 'supabase_user_validation',
    );
    const totalStage = timingRecords.find(
      record => record.stage === 'require_admin_total',
    );

    expect(validationStage).toMatchObject({ outcome: stageOutcome });
    expect(validationStage.durationMs).toBeGreaterThanOrEqual(0);
    expect(totalStage).toMatchObject({ outcome: authOutcome });
    expect(totalStage.stages).toHaveProperty('supabase_user_validation');
    expect(infoSpy).toHaveBeenCalledTimes(2);
    infoSpy.mockRestore();
  });

  it('rejects a validated Supabase response without a user ID', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      supabaseUserResponse(true, {}),
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'test-key');

    const result = await requireAdmin(makeRequest(), makePool());

    expect(result).toBeNull();
  });

  it('throws when Supabase authentication configuration is missing', async () => {
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_ANON_KEY', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');

    await expect(
      requireAdmin(makeRequest(), makePool()),
    ).rejects.toThrow('Supabase authentication configuration is missing.');
  });

  it('uses the fallback Vite Supabase configuration', async () => {
    const fetchMock = vi.fn().mockResolvedValue(supabaseUserResponse());
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co///');
    vi.stubEnv('SUPABASE_ANON_KEY', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable-key');

    const pool = makePool(
      { rowCount: 0, rows: [] },
    );

    await requireAdmin(makeRequest(), pool);

    expect(fetchMock).toHaveBeenCalledWith(
      'https://project.supabase.co/auth/v1/user',
      expect.objectContaining({
        headers: {
          apikey: 'publishable-key',
          Authorization: `Bearer ${makeToken()}`,
        },
      }),
    );
  });
});

describe('requireAdmin: admin account validation', () => {
  function setup() {
    const fetchMock = vi.fn().mockResolvedValue(supabaseUserResponse());
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'test-key');
    return fetchMock;
  }

  it('rejects an admin account that does not exist or is inactive', async () => {
    setup();

    const pool = makePool({ rowCount: 0, rows: [] });

    const result = await requireAdmin(makeRequest(), pool);

    expect(result).toBeNull();
    expect(pool.query).toHaveBeenCalledOnce();
  });

  it('rejects a super admin assigned to a store', async () => {
    setup();

    const pool = makePool({
      rowCount: 1,
      rows: [{ ...activeSuperAdmin, store_id: 'store-y' }],
    });

    const result = await requireAdmin(makeRequest(), pool);

    expect(result).toBeNull();
    expect(pool.query).toHaveBeenCalledOnce();
  });

  it('rejects a store admin without a store assignment', async () => {
    setup();

    const pool = makePool({
      rowCount: 1,
      rows: [{ ...activeStoreAdmin, store_id: null }],
    });

    const result = await requireAdmin(makeRequest(), pool);

    expect(result).toBeNull();
    expect(pool.query).toHaveBeenCalledOnce();
  });

  it('rejects a store admin without a store slug', async () => {
    setup();

    const pool = makePool({
      rowCount: 1,
      rows: [{ ...activeStoreAdmin, store_slug: null }],
    });

    const result = await requireAdmin(makeRequest(), pool);

    expect(result).toBeNull();
    expect(pool.query).toHaveBeenCalledOnce();
  });

  it('rejects a store admin whose store is inactive', async () => {
    setup();

    const pool = makePool({
      rowCount: 1,
      rows: [{ ...activeStoreAdmin, store_is_active: false }],
    });

    const result = await requireAdmin(makeRequest(), pool);

    expect(result).toBeNull();
    expect(pool.query).toHaveBeenCalledOnce();
  });

  it('rejects an unknown admin role', async () => {
    setup();

    const pool = makePool({
      rowCount: 1,
      rows: [{ ...activeSuperAdmin, role: 'owner' }],
    });

    const result = await requireAdmin(makeRequest(), pool);

    expect(result).toBeNull();
    expect(pool.query).toHaveBeenCalledOnce();
  });
});

describe('requireAdmin: application sessions', () => {
  function setup() {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(supabaseUserResponse()));
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'test-key');
  }

  it('rejects an unknown application session by default', async () => {
    setup();
    const pool = makePool({ rowCount: 1, rows: [{ ...activeSuperAdmin, app_session_id: null }] });
    expect(await requireAdmin(makeRequest(), pool)).toBeNull();
    expect(pool.query).toHaveBeenCalledOnce();
    expect(pool.query.mock.calls[0][1]).toEqual([adminId, sessionId]);
  });

  it('allows session bootstrap only when explicitly enabled', async () => {
    setup();
    const pool = makePool({ rowCount: 1, rows: [{ ...activeSuperAdmin, app_session_id: null }] });
    const result = await requireAdmin(makeRequest(), pool, { allowSessionBootstrap: true });
    expect(result).toMatchObject({
      ...activeSuperAdmin,
      app_session_id: null,
      supabase_session_id: sessionId,
      needs_session_bootstrap: true,
    });
    expect(pool.query).toHaveBeenCalledOnce();
  });

  it('rejects an ended application session', async () => {
    setup();
    const pool = makePool({ rowCount: 1, rows: [{
      ...activeSuperAdmin,
      app_session_id: appSessionId,
      app_session_ended_at: new Date(),
      app_session_revoked_at: null,
    }] });
    expect(await requireAdmin(makeRequest(), pool)).toBeNull();
    expect(pool.query).toHaveBeenCalledOnce();
  });

  it('rejects a revoked application session', async () => {
    setup();
    const pool = makePool({ rowCount: 1, rows: [{
      ...activeSuperAdmin,
      app_session_id: appSessionId,
      app_session_ended_at: null,
      app_session_revoked_at: new Date(),
    }] });
    expect(await requireAdmin(makeRequest(), pool)).toBeNull();
    expect(pool.query).toHaveBeenCalledOnce();
  });

  it('returns a valid super admin without writing a heartbeat', async () => {
    setup();
    const pool = makePool({ rowCount: 1, rows: [{
      ...activeSuperAdmin,
      app_session_id: appSessionId,
      app_session_ended_at: null,
      app_session_revoked_at: null,
    }] });
    const result = await requireAdmin(makeRequest(), pool);
    expect(result).toMatchObject({
      ...activeSuperAdmin,
      supabase_session_id: sessionId,
      app_session_id: appSessionId,
    });
    expect(pool.query).toHaveBeenCalledOnce();
  });

  it('returns a valid store admin with its store scope and session', async () => {
    setup();
    const pool = makePool({ rowCount: 1, rows: [{
      ...activeStoreAdmin,
      app_session_id: appSessionId,
      app_session_ended_at: null,
      app_session_revoked_at: null,
    }] });
    const result = await requireAdmin(makeRequest(), pool);
    expect(result).toMatchObject({
      ...activeStoreAdmin,
      app_session_id: appSessionId,
      supabase_session_id: sessionId,
    });
    expect(pool.query).toHaveBeenCalledOnce();
  });

  it('records pool acquisition separately from query execution and releases the client', async () => {
    setup();
    const pool = makePool({ rowCount: 1, rows: [{
      ...activeSuperAdmin,
      app_session_id: appSessionId,
      app_session_ended_at: null,
      app_session_revoked_at: null,
    }] });
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

    await expect(requireAdmin(makeRequest(), pool)).resolves.toMatchObject({
      id: adminId,
      app_session_id: appSessionId,
    });

    const timingRecords = infoSpy.mock.calls
      .filter(([, payload]) => typeof payload === 'string')
      .map(([, payload]) => JSON.parse(payload));
    expect(timingRecords.find(record => record.stage === 'admin_database_pool_acquire'))
      .toMatchObject({ outcome: 'acquired' });
    expect(timingRecords.find(record => record.stage === 'admin_database_lookup'))
      .toMatchObject({ outcome: 'success', rowCount: 1 });
    expect(pool.connect).toHaveBeenCalledOnce();
    expect(pool.client.query).toHaveBeenCalledOnce();
    expect(pool.client.release).toHaveBeenCalledOnce();
    infoSpy.mockRestore();
  });

  it('binds the Supabase user ID and session ID as parameters', async () => {
    setup();
    const pool = makePool({ rowCount: 1, rows: [{
      ...activeSuperAdmin,
      app_session_id: appSessionId,
      app_session_ended_at: null,
      app_session_revoked_at: null,
    }] });
    await requireAdmin(makeRequest(), pool);
    expect(pool.query.mock.calls[0][1]).toEqual([adminId, sessionId]);
  });
});

describe('recordAdminSessionHeartbeat', () => {
  it('updates only the authenticated active application session', async () => {
    const pool = makePool({ rowCount: 1, rows: [] });
    await expect(recordAdminSessionHeartbeat(pool, {
      id: adminId,
      app_session_id: appSessionId,
    })).resolves.toBe(true);
    expect(pool.query).toHaveBeenCalledOnce();
    expect(pool.query.mock.calls[0][1]).toEqual([appSessionId, adminId]);
    expect(pool.query.mock.calls[0][0]).toContain('ended_at IS NULL');
    expect(pool.query.mock.calls[0][0]).toContain('revoked_at IS NULL');
  });

  it('rejects a session revoked before the heartbeat update', async () => {
    const pool = makePool({ rowCount: 0, rows: [] });
    await expect(recordAdminSessionHeartbeat(pool, {
      id: adminId,
      app_session_id: appSessionId,
    })).resolves.toBe(false);
  });

  it('does not issue an update without an application session ID', async () => {
    const pool = makePool();
    await expect(recordAdminSessionHeartbeat(pool, { id: adminId })).resolves.toBe(false);
    expect(pool.query).not.toHaveBeenCalled();
  });
});

describe('canAccessStore', () => {
  it('rejects a missing admin', () => {
    expect(canAccessStore(null, 'yotaabo')).toBe(false);
  });

  it('rejects an empty storefront', () => {
    expect(canAccessStore(activeSuperAdmin, '')).toBe(false);
  });

  it('allows a super admin to access either storefront', () => {
    expect(canAccessStore(activeSuperAdmin, 'yotaabo')).toBe(true);
    expect(canAccessStore(activeSuperAdmin, 'poshies')).toBe(true);
  });

  it('allows a store admin to access their own storefront', () => {
    expect(canAccessStore(activeStoreAdmin, 'yotaabo')).toBe(true);
  });

  it('rejects a store admin accessing another storefront', () => {
    expect(canAccessStore(activeStoreAdmin, 'poshies')).toBe(false);
  });

  it('rejects unknown roles', () => {
    expect(
      canAccessStore({ ...activeSuperAdmin, role: 'owner' }, 'yotaabo'),
    ).toBe(false);
  });
});
