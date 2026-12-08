import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { instrumentPgPool, poolSnapshot } from '../../netlify/functions/_shared/pg-pool-telemetry.mjs';

describe('PostgreSQL pool telemetry', () => {
  afterEach(() => vi.restoreAllMocks());

  it('records lifecycle events with pool counters and no connection details', () => {
    const pool = new EventEmitter();
    Object.assign(pool, { totalCount: 2, idleCount: 1, waitingCount: 3 });
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});

    expect(instrumentPgPool(pool, 'activity')).toBe(pool);
    pool.emit('connect');
    pool.emit('acquire');
    pool.emit('release', {}, undefined);

    const records = info.mock.calls.map(([, payload]) => JSON.parse(payload));
    expect(records).toEqual([
      { endpoint: 'activity', event: 'connect', totalCount: 2, idleCount: 1, waitingCount: 3 },
      { endpoint: 'activity', event: 'acquire', totalCount: 2, idleCount: 1, waitingCount: 3 },
      { endpoint: 'activity', event: 'release', totalCount: 2, idleCount: 1, waitingCount: 3 },
    ]);
    expect(JSON.stringify(records)).not.toMatch(/password|connectionString|sql|token/i);
  });

  it('returns a current pool counter snapshot', () => {
    const pool = { totalCount: 2, idleCount: 1, waitingCount: 0 };
    expect(poolSnapshot(pool)).toEqual({
      totalCount: 2,
      idleCount: 1,
      waitingCount: 0,
    });
  });
});
