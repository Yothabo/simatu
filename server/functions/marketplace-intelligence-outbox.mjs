import { randomUUID, timingSafeEqual } from 'node:crypto';
import { Pool } from 'pg';
import { signIntelligenceRequest } from '../../intelligence/server/ingest.mjs';
import { validateIntelligenceEvent } from '../../intelligence/contracts/events.mjs';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

export const INTELLIGENCE_OUTBOX_BATCH_SIZE = 50;
export const INTELLIGENCE_OUTBOX_MAX_ATTEMPTS = 8;
export const INTELLIGENCE_OUTBOX_LOCK_SECONDS = 90;
export const INTELLIGENCE_PUBLISH_TIMEOUT_MS = 8000;

let pool;

function defaultPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: runtimeDatabaseUrl(),
      ssl: marketplaceDbSsl(),
      max: 1,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
  }
  return pool;
}

const json = (body, status = 200) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'no-store' },
});

function isAuthorized(request, secret) {
  if (typeof secret !== 'string' || secret.length < 16) return false;
  const supplied = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from('Bearer ' + secret);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function validateIntelligenceIngestionUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:'
      && parsed.pathname === '/api/intelligence-events'
      && !parsed.username
      && !parsed.password
      && !parsed.search
      && !parsed.hash;
  } catch {
    return false;
  }
}

export function intelligenceOutboxRetryDelaySeconds(attemptCount) {
  const attempts = Number.isInteger(attemptCount) ? Math.max(1, attemptCount) : 1;
  return Math.min(900, 5 * (2 ** Math.min(attempts - 1, 8)));
}

function eventFromRow(row) {
  const occurredAt = row.occurred_at instanceof Date
    ? row.occurred_at.toISOString()
    : new Date(row.occurred_at).toISOString();
  const event = {
    event_id: row.event_id,
    event_type: row.event_type,
    schema_version: row.schema_version,
    occurred_at: occurredAt,
    source: row.source,
    correlation_id: row.correlation_id,
    payload: row.payload,
  };
  if (row.session_key) event.session_key = row.session_key;
  return event;
}

function normalizeErrorCode(value) {
  const candidate = typeof value === 'string' ? value.toUpperCase() : '';
  return /^[A-Z0-9_]{1,64}$/.test(candidate) ? candidate : 'PUBLISH_FAILED';
}

async function claimBatch(limit, claimToken) {
  const client = await defaultPool().connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(`
      WITH candidates AS (
        SELECT id
        FROM private.marketplace_intelligence_outbox
        WHERE (
          (delivery_status IN ('pending', 'retry') AND next_attempt_at <= now())
          OR
          (delivery_status = 'processing' AND locked_until < now())
        )
        ORDER BY created_at, id
        FOR UPDATE SKIP LOCKED
        LIMIT $1
      )
      UPDATE private.marketplace_intelligence_outbox AS outbox
      SET delivery_status = 'processing',
          attempt_count = LEAST(outbox.attempt_count + 1, $3::smallint),
          claim_token = $2::uuid,
          locked_until = now() + ($4::text || ' seconds')::interval,
          last_error_code = NULL
      FROM candidates
      WHERE outbox.id = candidates.id
      RETURNING outbox.id, outbox.event_id, outbox.source, outbox.event_type,
                outbox.schema_version, outbox.occurred_at, outbox.correlation_id,
                outbox.session_key, outbox.payload, outbox.attempt_count
    `, [limit, claimToken, INTELLIGENCE_OUTBOX_MAX_ATTEMPTS, INTELLIGENCE_OUTBOX_LOCK_SECONDS]);
    await client.query('COMMIT');
    return result.rows;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function markPublished(ids, claimToken) {
  const result = await defaultPool().query(`
    UPDATE private.marketplace_intelligence_outbox
    SET delivery_status = 'published',
        published_at = now(),
        claim_token = NULL,
        locked_until = NULL,
        last_error_code = NULL
    WHERE id = ANY($1::bigint[])
      AND claim_token = $2::uuid
      AND delivery_status = 'processing'
    RETURNING id
  `, [ids, claimToken]);
  return result.rowCount || 0;
}

async function markFailed(ids, claimToken, errorCode, nextAttemptAt, deadLetterImmediately = false) {
  const result = await defaultPool().query(`
    UPDATE private.marketplace_intelligence_outbox
    SET delivery_status = CASE
          WHEN $5::boolean OR attempt_count >= $6::smallint THEN 'dead_lettered'
          ELSE 'retry'
        END,
        next_attempt_at = $3::timestamptz,
        claim_token = NULL,
        locked_until = NULL,
        last_error_code = $4
    WHERE id = ANY($1::bigint[])
      AND claim_token = $2::uuid
      AND delivery_status = 'processing'
    RETURNING delivery_status
  `, [ids, claimToken, nextAttemptAt, errorCode, deadLetterImmediately, INTELLIGENCE_OUTBOX_MAX_ATTEMPTS]);
  return {
    updated: result.rowCount || 0,
    deadLettered: result.rows.filter(row => row.delivery_status === 'dead_lettered').length,
  };
}

export function createIntelligenceOutboxPublisherHandler({
  env = process.env,
  claim = claimBatch,
  publish = globalThis.fetch,
  complete = markPublished,
  fail = markFailed,
  now = () => Date.now(),
  logger = console,
} = {}) {
  return async function publishIntelligenceOutbox(request) {
    if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);

    if (typeof env.CRON_SECRET !== 'string' || env.CRON_SECRET.length < 16) {
      return json({ error: 'Scheduled publisher is not configured.' }, 503);
    }
    if (!isAuthorized(request, env.CRON_SECRET)) {
      return json({ error: 'Unauthorized.' }, 401);
    }
    if (env.INTELLIGENCE_PUBLISHER_ENABLED !== 'true') {
      return json({ ok: true, skipped: true, reason: 'disabled' });
    }

    if (!validateIntelligenceIngestionUrl(env.INTELLIGENCE_INGESTION_URL)
      || typeof env.INTELLIGENCE_INGESTION_SECRET !== 'string'
      || Buffer.byteLength(env.INTELLIGENCE_INGESTION_SECRET, 'utf8') < 32
      || typeof env.SUPABASE_DB_RUNTIME_URL !== 'string'
      || typeof claim !== 'function'
      || typeof publish !== 'function'
      || typeof complete !== 'function'
      || typeof fail !== 'function') {
      return json({ error: 'Intelligence publisher configuration is incomplete.' }, 503);
    }

    const claimToken = randomUUID();
    let rows;
    try {
      rows = await claim(INTELLIGENCE_OUTBOX_BATCH_SIZE, claimToken);
    } catch (error) {
      logger.error('[intelligence-outbox] claim failed', error?.code || 'unknown');
      return json({ error: 'Intelligence outbox is temporarily unavailable.' }, 503);
    }

    if (!Array.isArray(rows)) {
      logger.error('[intelligence-outbox] claim returned an invalid batch.');
      return json({ error: 'Intelligence outbox returned an invalid batch.' }, 503);
    }
    if (rows.length === 0) return json({ ok: true, claimed: 0, published: 0, duplicates: 0, invalid: 0 });
    if (rows.length > INTELLIGENCE_OUTBOX_BATCH_SIZE) {
      logger.error('[intelligence-outbox] claim exceeded the batch limit.');
      return json({ error: 'Intelligence outbox returned an oversized batch.' }, 503);
    }

    const validRows = [];
    const events = [];
    const invalidIds = [];
    for (const row of rows) {
      try {
        const event = eventFromRow(row);
        const validationError = event.source === 'simatu-marketplace'
          ? validateIntelligenceEvent(event)
          : 'Unexpected event source.';
        if (validationError) {
          invalidIds.push(row.id);
        } else {
          validRows.push(row);
          events.push(event);
        }
      } catch {
        invalidIds.push(row.id);
      }
    }

    if (invalidIds.length > 0) {
      try {
        await fail(invalidIds, claimToken, 'INVALID_OUTBOX_EVENT', new Date(now() + 60000).toISOString(), true);
      } catch (markError) {
        logger.error('[intelligence-outbox] invalid-event state update failed', markError?.code || 'unknown');
        return json({ error: 'An invalid outbox event could not be quarantined.' }, 503);
      }
      logger.error('[intelligence-outbox] invalid stored event quarantined', 'INVALID_OUTBOX_EVENT');
    }

    if (validRows.length === 0) {
      return json({ ok: true, claimed: rows.length, published: 0, duplicates: 0, invalid: invalidIds.length });
    }

    const rawBody = JSON.stringify({ events });
    const timestamp = String(Math.floor(now() / 1000));
    const signature = signIntelligenceRequest(env.INTELLIGENCE_INGESTION_SECRET, timestamp, rawBody);
    let response;
    let result;
    let failureCode = 'PUBLISH_FAILED';

    try {
      response = await publish(env.INTELLIGENCE_INGESTION_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-simatu-event-source': 'simatu-marketplace',
          'x-simatu-event-timestamp': timestamp,
          'x-simatu-event-signature': signature,
        },
        body: rawBody,
        signal: AbortSignal.timeout(INTELLIGENCE_PUBLISH_TIMEOUT_MS),
      });
      if (!response.ok || response.status !== 202) {
        failureCode = 'HTTP_' + response.status;
        throw new Error(failureCode);
      }
      result = await response.json();
      if (!result || !Number.isInteger(result.accepted) || !Number.isInteger(result.duplicates)
        || result.accepted < 0 || result.duplicates < 0
        || result.accepted + result.duplicates !== events.length) {
        failureCode = 'INVALID_ACK';
        throw new Error(failureCode);
      }
    } catch (error) {
      if (failureCode === 'PUBLISH_FAILED') failureCode = normalizeErrorCode(error?.code);
      const maxAttempts = Math.max(...validRows.map(row => Number(row.attempt_count) || 1));
      const delaySeconds = intelligenceOutboxRetryDelaySeconds(maxAttempts);
      try {
        const failure = await fail(
          validRows.map(row => row.id),
          claimToken,
          failureCode,
          new Date(now() + delaySeconds * 1000).toISOString(),
        );
        logger.error('[intelligence-outbox] delivery failed', failureCode);
        return json({
          error: 'Intelligence delivery failed; retry has been scheduled.',
          claimed: rows.length,
          invalid: invalidIds.length,
          deadLettered: failure?.deadLettered || 0,
        }, 503);
      } catch (markError) {
        logger.error('[intelligence-outbox] retry state update failed', markError?.code || 'unknown');
        return json({ error: 'Intelligence delivery failed and retry state could not be updated.' }, 503);
      }
    }

    try {
      const completed = await complete(validRows.map(row => row.id), claimToken);
      if (completed !== validRows.length) {
        logger.error('[intelligence-outbox] acknowledgement did not match the claimed batch.');
        return json({ error: 'Intelligence delivery acknowledgement was incomplete.' }, 503);
      }
    } catch (error) {
      logger.error('[intelligence-outbox] acknowledgement failed', error?.code || 'unknown');
      return json({ error: 'Intelligence acknowledgement could not be recorded.' }, 503);
    }

    return json({
      ok: true,
      claimed: rows.length,
      published: result.accepted,
      duplicates: result.duplicates,
      invalid: invalidIds.length,
    });
  };
}

export default createIntelligenceOutboxPublisherHandler();
