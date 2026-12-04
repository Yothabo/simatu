import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import {
  AdminSessionRequestError,
  updateAppSession,
} from '../../src/features/admin/auth/adminSession.api';

const session = {
  access_token: 'test-access-token',
} as Session;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('admin application session API', () => {
  it('preserves authorization status so the admin UI can revoke stale access', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Session is not active.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    ));

    await expect(updateAppSession(session, 'heartbeat')).rejects.toMatchObject({
      name: 'AdminSessionRequestError',
      status: 401,
      message: 'Session is not active.',
    });
  });

  it('preserves forbidden responses as authorization failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Administrator access revoked.' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    ));

    await expect(updateAppSession(session, 'heartbeat')).rejects.toBeInstanceOf(
      AdminSessionRequestError,
    );
    await expect(updateAppSession(session, 'heartbeat')).rejects.toMatchObject({
      status: 403,
    });
  });

  it('accepts a successful heartbeat', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200 }),
    ));

    await expect(updateAppSession(session, 'heartbeat')).resolves.toBeUndefined();
  });
});
