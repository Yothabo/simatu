import { createHmac, timingSafeEqual } from 'node:crypto';
import { validateIntelligenceBatch } from '../contracts/events.mjs';

export const MAX_INTELLIGENCE_BODY_BYTES = 65536;
export const MAX_INTELLIGENCE_CLOCK_SKEW_SECONDS = 300;

const json = (body, status) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'no-store' },
});

export function isValidIntelligenceDatabaseUrl(value) {
  if (typeof value !== 'string' || !value) return false;
  try {
    const parsed = new URL(value);
    return ['postgres:', 'postgresql:'].includes(parsed.protocol)
      && Boolean(parsed.hostname)
      && Boolean(parsed.port)
      && Boolean(parsed.pathname && parsed.pathname !== '/');
  } catch {
    return false;
  }
}

export function signIntelligenceRequest(secret, timestamp, rawBody) {
  const body = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), 'utf8');
  return createHmac('sha256', secret)
    .update(Buffer.from(String(timestamp) + '.', 'utf8'))
    .update(body)
    .digest('hex');
}

export function verifyIntelligenceRequestSignature({
  secret,
  timestamp,
  signature,
  rawBody,
  nowMs = Date.now(),
}) {
  if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32) return false;
  if (typeof timestamp !== 'string' || !/^\d{10}$/.test(timestamp)) return false;
  if (typeof signature !== 'string' || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const timestampSeconds = Number(timestamp);
  if (Math.abs(Math.floor(nowMs / 1000) - timestampSeconds) > MAX_INTELLIGENCE_CLOCK_SKEW_SECONDS) return false;
  const expected = Buffer.from(signIntelligenceRequest(secret, timestamp, rawBody), 'hex');
  const received = Buffer.from(signature, 'hex');
  return expected.length === received.length && timingSafeEqual(expected, received);
}

function allowedSources(value) {
  return new Set(String(value || '').split(',').map(source => source.trim()).filter(Boolean));
}

export function createIntelligenceEventIngestHandler({
  env = process.env,
  persistEvents,
  now = () => Date.now(),
  logger = console,
} = {}) {
  return async request => {
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

    if (!isValidIntelligenceDatabaseUrl(env.INTELLIGENCE_DATABASE_URL)
      || typeof persistEvents !== 'function'
      || typeof env.INTELLIGENCE_INGESTION_SECRET !== 'string'
      || Buffer.byteLength(env.INTELLIGENCE_INGESTION_SECRET, 'utf8') < 32) {
      return json({ error: 'Intelligence ingestion is not configured.' }, 503);
    }

    const source = request.headers.get('x-simatu-event-source') || '';
    const sources = allowedSources(env.INTELLIGENCE_ALLOWED_SOURCES);
    if (!sources.has(source)) return json({ error: 'Event source is not authorized.' }, 403);

    const contentLength = Number(request.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_INTELLIGENCE_BODY_BYTES) {
      return json({ error: 'Event batch is too large.' }, 413);
    }

    let rawBody;
    try {
      rawBody = Buffer.from(await request.arrayBuffer());
    } catch {
      return json({ error: 'Unable to read event batch.' }, 400);
    }
    if (rawBody.byteLength > MAX_INTELLIGENCE_BODY_BYTES) {
      return json({ error: 'Event batch is too large.' }, 413);
    }

    const timestamp = request.headers.get('x-simatu-event-timestamp') || '';
    const signature = request.headers.get('x-simatu-event-signature') || '';
    if (!verifyIntelligenceRequestSignature({
      secret: env.INTELLIGENCE_INGESTION_SECRET,
      timestamp,
      signature,
      rawBody,
      nowMs: now(),
    })) {
      return json({ error: 'Event signature is invalid or expired.' }, 401);
    }

    let decodedBody;
    try {
      decodedBody = new TextDecoder('utf-8', { fatal: true }).decode(rawBody);
    } catch {
      return json({ error: 'Event batch must be valid UTF-8.' }, 400);
    }

    let body;
    try {
      body = JSON.parse(decodedBody);
    } catch {
      return json({ error: 'Invalid JSON.' }, 400);
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).length !== 1 || !Object.hasOwn(body, 'events')) {
      return json({ error: 'Request body must contain only an events array.' }, 400);
    }

    const validation = validateIntelligenceBatch(body.events, source);
    if (!validation.valid) return json({ error: validation.error }, 400);

    try {
      const inserted = await persistEvents(validation.events);
      if (!Number.isInteger(inserted) || inserted < 0 || inserted > validation.events.length) {
        throw new Error('Intelligence persistence returned an invalid insert count.');
      }
      return json({
        accepted: inserted,
        duplicates: validation.events.length - inserted,
      }, 202);
    } catch (error) {
      logger.error('[intelligence-events] persistence failed', error?.code || 'unknown');
      return json({ error: 'Intelligence event storage is temporarily unavailable.' }, 503);
    }
  };
}
