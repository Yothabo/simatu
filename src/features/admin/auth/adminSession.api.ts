import type { Session } from '@supabase/supabase-js';

export class AdminSessionRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'AdminSessionRequestError';
  }
}

export async function updateAppSession(
  currentSession: Session,
  action: 'heartbeat' | 'logout',
  signal?: AbortSignal,
) {
  const response = await fetch('/api/admin-session', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${currentSession.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action }),
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);

    throw new AdminSessionRequestError(
      payload?.error || 'Unable to update administrator session.',
      response.status,
    );
  }
}
