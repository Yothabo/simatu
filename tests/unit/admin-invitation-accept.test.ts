import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  query: vi.fn(),
  release: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { connect: mocks.connect };
    }
  },
}));

import acceptInvitation from '../../netlify/functions/admin-invitations-accept.mjs';

const adminId = '123e4567-e89b-42d3-a456-426614174000';
const invitationId = '223e4567-e89b-42d3-a456-426614174000';
const storeId = '323e4567-e89b-42d3-a456-426614174000';

function makeClient() {
  return {
    query: mocks.query,
    release: mocks.release,
  };
}

function makeRequest() {
  return new Request('https://example.test/.netlify/functions/admin-invitations-accept', {
    method: 'POST',
    headers: {
      authorization: 'Bearer verified-token',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ invitationId }),
  });
}

function mockInvitation(overrides: Record<string, unknown> = {}) {
  return {
    invitation_id: invitationId,
    admin_id: adminId,
    email: 'invitee@example.com',
    status: 'pending',
    expires_at: new Date(Date.now() + 60_000).toISOString(),
    is_active: false,
    admin_email: 'invitee@example.com',
    admin_role: 'store_admin',
    store_id: storeId,
    store_is_active: true,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
  vi.stubEnv('SUPABASE_ANON_KEY', 'test-anon-key');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: vi.fn().mockResolvedValue({
      id: adminId,
      email: 'invitee@example.com',
    }),
  }));

  mocks.connect.mockResolvedValue(makeClient());
  mocks.query.mockResolvedValue({ rowCount: 1, rows: [] });
});

describe('administrator invitation acceptance authorization', () => {
  it('rejects a legacy invitation targeting a Super Admin', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [mockInvitation({ admin_role: 'super_admin', store_id: null })] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // ROLLBACK

    const response = await acceptInvitation(makeRequest());

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      error: 'This invitation is not eligible for Store Admin activation.',
    });
    expect(mocks.query.mock.calls.map(([sql]) => sql)).not.toContain(
      expect.stringContaining('UPDATE public.admins'),
    );
  });

  it('rejects a Store Admin invitation when its store is inactive', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [mockInvitation({ store_is_active: false })] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // ROLLBACK

    const response = await acceptInvitation(makeRequest());

    expect(response.status).toBe(403);
    expect(mocks.query.mock.calls.some(([sql]) => String(sql).includes('UPDATE public.admins'))).toBe(false);
  });

  it('activates an eligible Store Admin invitation', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [mockInvitation()] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // invitation accepted
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: adminId }] }) // admin activated
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // activity log
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // COMMIT

    const response = await acceptInvitation(makeRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ accepted: true });
    expect(mocks.query.mock.calls.some(([sql]) => String(sql).includes('UPDATE public.admins'))).toBe(true);
  });

  it('locks the invitation, administrator and associated store scope in its lookup', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [mockInvitation({ admin_role: 'super_admin', store_id: null })] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });

    await acceptInvitation(makeRequest());

    const lookup = String(mocks.query.mock.calls[1][0]);
    expect(lookup).toContain('LEFT JOIN public.stores');
    expect(lookup).toContain('a.role AS admin_role');
    expect(lookup).toContain('s.is_active AS store_is_active');
    expect(lookup).toContain('FOR UPDATE OF i, a');
  });
});
