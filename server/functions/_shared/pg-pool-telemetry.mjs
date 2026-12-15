/**
 * Emit low-cardinality pg.Pool lifecycle telemetry without exposing SQL,
 * connection details, credentials, or client identifiers.
 */
export function instrumentPgPool(pool, endpoint) {
  const snapshot = () => ({
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
  });

  for (const event of ['connect', 'acquire', 'release']) {
    pool.on(event, () => {
      console.info('[postgres-pool-event]', JSON.stringify({
        endpoint,
        event,
        ...snapshot(),
      }));
    });
  }

  return pool;
}

export function poolSnapshot(pool) {
  return {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
  };
}
