import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
  createIntelligenceEventIngestHandler,
  isValidIntelligenceDatabaseUrl,
  signIntelligenceRequest,
  verifyIntelligenceRequestSignature,
} from '../../../intelligence/server/ingest.mjs';
import { intelligenceDatabaseUrl } from '../../../intelligence/runtime/database.mjs';
import {
  INTELLIGENCE_EVENT_TYPES,
  validateIntelligenceBatch,
  validateIntelligenceEvent,
} from '../../../intelligence/contracts/events.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const migration = readFileSync(resolve(root, 'intelligence/database/001_event_ingestion.sql'), 'utf8');
const serviceContractMigration = readFileSync(resolve(root, 'intelligence/database/002_service_discovery_event_contract.sql'), 'utf8');
const secret = 'simatu-test-intelligence-secret-with-32-bytes-minimum';
const fixedNow = Date.parse('2026-12-25T12:00:00.000Z');
const eventId = 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1001';
const correlationId = 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1002';
const categoryEvent = {
  event_id: eventId,
  event_type: 'discovery.category_viewed',
  schema_version: 1,
  occurred_at: '2026-12-25T11:59:00.000Z',
  source: 'simatu-marketplace',
  correlation_id: correlationId,
  session_key: 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1003',
  payload: { category_slug: 'beauty' },
};

function signedRequest(body, overrides = {}) {
  const rawBody = JSON.stringify(body);
  const timestamp = String(Math.floor(fixedNow / 1000));
  return new Request('https://simatu.example/api/intelligence-events', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-simatu-event-source': 'simatu-marketplace',
      'x-simatu-event-timestamp': timestamp,
      'x-simatu-event-signature': signIntelligenceRequest(secret, timestamp, rawBody),
      ...overrides,
    },
    body: rawBody,
  });
}

const env = {
  INTELLIGENCE_DATABASE_URL: 'postgresql://intelligence_ingest:secret@db.example.test:6543/postgres',
  INTELLIGENCE_INGESTION_SECRET: secret,
  INTELLIGENCE_ALLOWED_SOURCES: 'simatu-marketplace',
};

describe('Intelligence event contract', () => {
  it('defines a versioned, finite event taxonomy', () => {
    expect(INTELLIGENCE_EVENT_TYPES).toEqual(['discovery.category_viewed', 'discovery.subcategory_viewed', 'service.viewed', 'service.search_submitted']);
    expect(validateIntelligenceEvent(categoryEvent)).toBeNull();
  });

  it('rejects direct personal data and arbitrary envelope fields', () => {
    expect(validateIntelligenceEvent({
      ...categoryEvent,
      payload: { category_slug: 'beauty', email: 'customer@example.test' },
    })).toContain('Unsupported payload field: email');
    expect(validateIntelligenceEvent({
      ...categoryEvent,
      customer_id: 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1004',
    })).toContain('Unsupported event envelope field: customer_id');
  });

  it('rejects invalid identifiers, unknown event types and unsupported schema versions', () => {
    expect(validateIntelligenceEvent({ ...categoryEvent, event_id: 'not-a-uuid' })).toBe('Invalid event_id.');
    expect(validateIntelligenceEvent({ ...categoryEvent, event_type: 'customer.profile_viewed' })).toBe('Unsupported event_type.');
    expect(validateIntelligenceEvent({ ...categoryEvent, schema_version: 2 })).toBe('Unsupported schema_version.');
  });

  it('validates event-specific payloads and source consistency', () => {
    expect(validateIntelligenceEvent({
      ...categoryEvent,
      event_type: 'service.viewed',
      payload: { service_id: eventId },
    })).toBeNull();
    expect(validateIntelligenceEvent({
      ...categoryEvent,
      event_type: 'service.search_submitted',
      payload: { result_count: 12, category_slug: 'beauty' },
    })).toBeNull();
    expect(validateIntelligenceEvent({
      ...categoryEvent,
      event_type: 'cart.item_added',
      payload: { cart_id: correlationId, offering_type: 'product', offering_id: eventId, quantity: 1 },
    })).toContain('Unsupported event_type.');
    expect(validateIntelligenceEvent({
      ...categoryEvent,
      event_type: 'service.search_submitted',
      payload: { result_count: 12, raw_search_text: 'near my house', client_budget: 500 },
    })).toContain('Unsupported payload field: raw_search_text');
    expect(validateIntelligenceBatch([{ ...categoryEvent, source: 'other-source' }], 'simatu-marketplace').valid).toBe(false);
  });

  it('rejects empty and oversized batches', () => {
    expect(validateIntelligenceBatch([], 'simatu-marketplace').valid).toBe(false);
    expect(validateIntelligenceBatch(Array.from({ length: 51 }, () => categoryEvent), 'simatu-marketplace').valid).toBe(false);
  });
});

describe('Intelligence request authentication', () => {
  it('validates the exact raw-body HMAC within the clock-skew window', () => {
    const timestamp = String(Math.floor(fixedNow / 1000));
    const rawBody = JSON.stringify({ events: [categoryEvent] });
    const signature = signIntelligenceRequest(secret, timestamp, rawBody);
    expect(verifyIntelligenceRequestSignature({ secret, timestamp, signature, rawBody, nowMs: fixedNow })).toBe(true);
    expect(verifyIntelligenceRequestSignature({ secret, timestamp, signature: '0'.repeat(64), rawBody, nowMs: fixedNow })).toBe(false);
    expect(verifyIntelligenceRequestSignature({ secret, timestamp, signature, rawBody, nowMs: fixedNow + 301000 })).toBe(false);
  });

  it('requires a sufficiently strong secret and a PostgreSQL URL', () => {
    expect(verifyIntelligenceRequestSignature({
      secret: 'short',
      timestamp: String(Math.floor(fixedNow / 1000)),
      signature: '0'.repeat(64),
      rawBody: '{}',
      nowMs: fixedNow,
    })).toBe(false);
    expect(isValidIntelligenceDatabaseUrl(env.INTELLIGENCE_DATABASE_URL)).toBe(true);
    expect(isValidIntelligenceDatabaseUrl('https://example.test')).toBe(false);
    expect(isValidIntelligenceDatabaseUrl('postgresql://db.example.test/postgres')).toBe(false);
    expect(() => intelligenceDatabaseUrl({ SUPABASE_DB_RUNTIME_URL: env.INTELLIGENCE_DATABASE_URL })).toThrow('INTELLIGENCE_DATABASE_URL is required.');
  });
});

describe('Intelligence ingestion endpoint', () => {
  it('accepts authenticated events and reports inserted and duplicate counts', async () => {
    const persistEvents = vi.fn().mockResolvedValue(1);
    const handler = createIntelligenceEventIngestHandler({ env, persistEvents, now: () => fixedNow });
    const response = await handler(signedRequest({ events: [categoryEvent, { ...categoryEvent, event_id: 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1006' }] }));
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ accepted: 1, duplicates: 1 });
    expect(persistEvents).toHaveBeenCalledOnce();
  });

  it('rejects an unapproved source and an invalid signature before persistence', async () => {
    const persistEvents = vi.fn().mockResolvedValue(1);
    const handler = createIntelligenceEventIngestHandler({ env, persistEvents, now: () => fixedNow });
    const wrongSource = await handler(signedRequest({ events: [categoryEvent] }, { 'x-simatu-event-source': 'unapproved' }));
    expect(wrongSource.status).toBe(403);
    const wrongSignature = await handler(signedRequest({ events: [categoryEvent] }, { 'x-simatu-event-signature': '0'.repeat(64) }));
    expect(wrongSignature.status).toBe(401);
    expect(persistEvents).not.toHaveBeenCalled();
  });

  it('rejects malformed events and oversized payloads', async () => {
    const persistEvents = vi.fn().mockResolvedValue(1);
    const handler = createIntelligenceEventIngestHandler({ env, persistEvents, now: () => fixedNow });
    const malformed = await handler(signedRequest({ events: [{ ...categoryEvent, payload: { email: 'x@example.test' } }] }));
    expect(malformed.status).toBe(400);
    const oversized = await handler(new Request('https://simatu.example/api/intelligence-events', {
      method: 'POST',
      headers: { 'x-simatu-event-source': 'simatu-marketplace', 'content-length': '70000' },
      body: 'x'.repeat(70000),
    }));
    expect(oversized.status).toBe(413);
    expect(persistEvents).not.toHaveBeenCalled();
  });

  it('fails closed when database configuration or persistence is unavailable', async () => {
    const missingConfig = await createIntelligenceEventIngestHandler({ env: {}, persistEvents: vi.fn() })(
      new Request('https://simatu.example/api/intelligence-events', { method: 'POST' }),
    );
    expect(missingConfig.status).toBe(503);
    const persistEvents = vi.fn().mockRejectedValue(new Error('database offline'));
    const handler = createIntelligenceEventIngestHandler({
      env,
      persistEvents,
      now: () => fixedNow,
      logger: { error: vi.fn() },
    });
    const response = await handler(signedRequest({ events: [categoryEvent] }));
    expect(response.status).toBe(503);
  });

  it('rejects non-POST methods', async () => {
    const handler = createIntelligenceEventIngestHandler({ env, persistEvents: vi.fn(), now: () => fixedNow });
    expect((await handler(new Request('https://simatu.example/api/intelligence-events'))).status).toBe(405);
  });
});

describe('Intelligence SQL isolation', () => {
  it('uses a private schema, RLS and insert-only ingestion privileges', () => {
    expect(migration).toContain('CREATE SCHEMA IF NOT EXISTS intelligence');
    expect(migration).toContain('ENABLE ROW LEVEL SECURITY');
    expect(migration).toContain('FORCE ROW LEVEL SECURITY');
    expect(migration).toContain('TO intelligence_ingest');
    expect(migration).not.toContain('FOR SELECT');
    expect(migration).toContain('GRANT INSERT ON intelligence.events TO intelligence_ingest');
    expect(serviceContractMigration).toContain("'service.viewed'");
    expect(serviceContractMigration).toContain("'service.search_submitted'");
    expect(serviceContractMigration).not.toContain("'catalogue.product_viewed'");
    expect(serviceContractMigration).not.toContain("'cart.item_added'");
    expect(serviceContractMigration).not.toContain("'order.created'");
    expect(migration).toMatch(/REVOKE ALL ON ALL TABLES IN SCHEMA intelligence FROM PUBLIC, anon, authenticated, service_role/i);
    expect(migration).not.toMatch(/GRANT .* TO (PUBLIC|anon|authenticated|service_role)/i);
    expect(migration).not.toMatch(/SECURITY DEFINER/i);
  });
});
