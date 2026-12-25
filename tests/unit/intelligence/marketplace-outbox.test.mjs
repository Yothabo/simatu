import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
  createIntelligenceOutboxPublisherHandler,
  INTELLIGENCE_OUTBOX_BATCH_SIZE,
  INTELLIGENCE_OUTBOX_MAX_ATTEMPTS,
  intelligenceOutboxRetryDelaySeconds,
  validateIntelligenceIngestionUrl,
} from '../../../server/functions/marketplace-intelligence-outbox.mjs';
import { verifyIntelligenceRequestSignature } from '../../../intelligence/server/ingest.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const migration = readFileSync(resolve(root, 'database/migrations/20261225_001_marketplace_intelligence_outbox.sql'), 'utf8');
const secret = 'simatu-marketplace-intelligence-secret-at-least-32-bytes';
const cronSecret = 'simatu-cron-secret-at-least-16';
const fixedNow = Date.parse('2026-12-25T14:00:00.000Z');
const orderId = 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1001';
const eventRow = {
  id: '17',
  event_id: 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1002',
  source: 'simatu-marketplace',
  event_type: 'order.created',
  schema_version: 1,
  occurred_at: new Date('2026-12-25T13:59:00.000Z'),
  correlation_id: orderId,
  session_key: null,
  payload: { order_id: orderId, order_status: 'pending' },
  attempt_count: 1,
};
const env = {
  CRON_SECRET: cronSecret,
  SUPABASE_DB_RUNTIME_URL: 'postgresql://postgres:secret@db.example.test:6543/postgres',
  INTELLIGENCE_PUBLISHER_ENABLED: 'true',
  INTELLIGENCE_INGESTION_URL: 'https://intelligence.example.test/api/intelligence-events',
  INTELLIGENCE_INGESTION_SECRET: secret,
};

function cronRequest(overrides = {}) {
  return new Request('https://simatu.example/api/intelligence-outbox-publisher', {
    method: 'GET',
    headers: { authorization: 'Bearer ' + cronSecret, ...overrides },
  });
}

describe('Marketplace Intelligence outbox configuration', () => {
  it('accepts only an HTTPS Intelligence ingestion endpoint without URL credentials or query data', () => {
    expect(validateIntelligenceIngestionUrl(env.INTELLIGENCE_INGESTION_URL)).toBe(true);
    expect(validateIntelligenceIngestionUrl('http://intelligence.example.test/api/intelligence-events')).toBe(false);
    expect(validateIntelligenceIngestionUrl('https://intelligence.example.test/other')).toBe(false);
    expect(validateIntelligenceIngestionUrl('https://user:pass@intelligence.example.test/api/intelligence-events')).toBe(false);
    expect(validateIntelligenceIngestionUrl('https://intelligence.example.test/api/intelligence-events?secret=x')).toBe(false);
  });

  it('uses bounded exponential retry delays and a fixed attempt ceiling', () => {
    expect(INTELLIGENCE_OUTBOX_MAX_ATTEMPTS).toBe(8);
    expect(intelligenceOutboxRetryDelaySeconds(1)).toBe(5);
    expect(intelligenceOutboxRetryDelaySeconds(2)).toBe(10);
    expect(intelligenceOutboxRetryDelaySeconds(8)).toBe(640);
    expect(intelligenceOutboxRetryDelaySeconds(20)).toBe(900);
  });
});

describe('Marketplace Intelligence outbox publisher', () => {
  it('publishes a signed batch and acknowledges only the exact claimed rows', async () => {
    const claim = vi.fn().mockResolvedValue([eventRow]);
    const complete = vi.fn().mockResolvedValue(1);
    const fail = vi.fn();
    let outbound;
    const publish = vi.fn(async (url, options) => {
      outbound = { url, options };
      return new Response(JSON.stringify({ accepted: 1, duplicates: 0 }), { status: 202 });
    });
    const handler = createIntelligenceOutboxPublisherHandler({
      env,
      claim,
      publish,
      complete,
      fail,
      now: () => fixedNow,
    });

    const response = await handler(cronRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, claimed: 1, published: 1, duplicates: 0, invalid: 0 });
    expect(claim).toHaveBeenCalledWith(INTELLIGENCE_OUTBOX_BATCH_SIZE, expect.any(String));
    expect(publish).toHaveBeenCalledOnce();
    expect(outbound.url).toBe(env.INTELLIGENCE_INGESTION_URL);
    expect(outbound.options.method).toBe('POST');
    expect(outbound.options.headers['x-simatu-event-source']).toBe('simatu-marketplace');
    expect(verifyIntelligenceRequestSignature({
      secret,
      timestamp: outbound.options.headers['x-simatu-event-timestamp'],
      signature: outbound.options.headers['x-simatu-event-signature'],
      rawBody: outbound.options.body,
      nowMs: fixedNow,
    })).toBe(true);
    expect(JSON.parse(outbound.options.body).events).toEqual([{
      event_id: eventRow.event_id,
      event_type: 'order.created',
      schema_version: 1,
      occurred_at: '2026-12-25T13:59:00.000Z',
      source: 'simatu-marketplace',
      correlation_id: orderId,
      payload: { order_id: orderId, order_status: 'pending' },
    }]);
    expect(complete).toHaveBeenCalledWith([eventRow.id], expect.any(String));
    expect(fail).not.toHaveBeenCalled();
  });

  it('does not publish when the outbox is empty', async () => {
    const publish = vi.fn();
    const handler = createIntelligenceOutboxPublisherHandler({
      env,
      claim: vi.fn().mockResolvedValue([]),
      publish,
      now: () => fixedNow,
    });
    const response = await handler(cronRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, claimed: 0, published: 0, duplicates: 0, invalid: 0 });
    expect(publish).not.toHaveBeenCalled();
  });

  it('schedules a retry after a non-202 response', async () => {
    const fail = vi.fn().mockResolvedValue({ updated: 1, deadLettered: 0 });
    const handler = createIntelligenceOutboxPublisherHandler({
      env,
      claim: vi.fn().mockResolvedValue([eventRow]),
      publish: vi.fn().mockResolvedValue(new Response('{}', { status: 503 })),
      complete: vi.fn(),
      fail,
      now: () => fixedNow,
      logger: { error: vi.fn() },
    });
    const response = await handler(cronRequest());
    expect(response.status).toBe(503);
    expect(fail).toHaveBeenCalledWith(
      [eventRow.id],
      expect.any(String),
      'HTTP_503',
      new Date(fixedNow + 5000).toISOString(),
    );
  });

  it('quarantines an invalid stored event instead of sending it to Intelligence', async () => {
    const fail = vi.fn().mockResolvedValue({ updated: 1, deadLettered: 1 });
    const publish = vi.fn();
    const handler = createIntelligenceOutboxPublisherHandler({
      env,
      claim: vi.fn().mockResolvedValue([{
        ...eventRow,
        payload: { order_id: orderId, order_status: 'pending', email: 'private@example.test' },
      }]),
      publish,
      fail,
      now: () => fixedNow,
      logger: { error: vi.fn() },
    });
    const response = await handler(cronRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, claimed: 1, published: 0, duplicates: 0, invalid: 1 });
    expect(fail).toHaveBeenCalledWith([eventRow.id], expect.any(String), 'INVALID_OUTBOX_EVENT', expect.any(String), true);
    expect(publish).not.toHaveBeenCalled();
  });

  it('quarantines a poison event without blocking valid events in the same claimed batch', async () => {
    const invalidRow = {
      ...eventRow,
      id: '18',
      event_id: 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1003',
      payload: { order_id: orderId, order_status: 'pending', email: 'private@example.test' },
    };
    const fail = vi.fn().mockResolvedValue({ updated: 1, deadLettered: 1 });
    const complete = vi.fn().mockResolvedValue(1);
    const publish = vi.fn().mockResolvedValue(new Response(JSON.stringify({ accepted: 1, duplicates: 0 }), { status: 202 }));
    const handler = createIntelligenceOutboxPublisherHandler({
      env,
      claim: vi.fn().mockResolvedValue([eventRow, invalidRow]),
      publish,
      complete,
      fail,
      now: () => fixedNow,
      logger: { error: vi.fn() },
    });
    const response = await handler(cronRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, claimed: 2, published: 1, duplicates: 0, invalid: 1 });
    expect(fail).toHaveBeenCalledWith([invalidRow.id], expect.any(String), 'INVALID_OUTBOX_EVENT', expect.any(String), true);
    expect(complete).toHaveBeenCalledWith([eventRow.id], expect.any(String));
    expect(JSON.parse(publish.mock.calls[0][1].body).events).toHaveLength(1);
  });

  it('rejects an invalid acknowledgement and does not mark events published', async () => {
    const fail = vi.fn().mockResolvedValue({ updated: 1, deadLettered: 0 });
    const complete = vi.fn();
    const handler = createIntelligenceOutboxPublisherHandler({
      env,
      claim: vi.fn().mockResolvedValue([eventRow]),
      publish: vi.fn().mockResolvedValue(new Response(JSON.stringify({ accepted: 0, duplicates: 0 }), { status: 202 })),
      complete,
      fail,
      now: () => fixedNow,
      logger: { error: vi.fn() },
    });
    const response = await handler(cronRequest());
    expect(response.status).toBe(503);
    expect(fail).toHaveBeenCalledWith([eventRow.id], expect.any(String), 'INVALID_ACK', expect.any(String));
    expect(complete).not.toHaveBeenCalled();
  });

  it('requires cron authentication and fails closed when publisher configuration is incomplete', async () => {
    const claim = vi.fn();
    const handler = createIntelligenceOutboxPublisherHandler({ env, claim });
    expect((await handler(cronRequest({ authorization: 'Bearer wrong' }))).status).toBe(401);
    expect((await handler(new Request('https://simatu.example/api/intelligence-outbox-publisher', { method: 'POST' }))).status).toBe(405);
    const missing = createIntelligenceOutboxPublisherHandler({ env: {}, claim });
    expect((await missing(cronRequest())).status).toBe(503);
    expect(claim).not.toHaveBeenCalled();
  });

  it('remains disabled until the explicit publisher flag is enabled', async () => {
    const claim = vi.fn();
    const handler = createIntelligenceOutboxPublisherHandler({
      env: { ...env, INTELLIGENCE_PUBLISHER_ENABLED: 'false' },
      claim,
    });
    const response = await handler(cronRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, skipped: true, reason: 'disabled' });
    expect(claim).not.toHaveBeenCalled();
  });

  it('fails closed if the claimed batch exceeds the contract maximum', async () => {
    const rows = Array.from({ length: INTELLIGENCE_OUTBOX_BATCH_SIZE + 1 }, (_, index) => ({
      ...eventRow,
      id: String(index + 1),
    }));
    const publish = vi.fn();
    const handler = createIntelligenceOutboxPublisherHandler({
      env,
      claim: vi.fn().mockResolvedValue(rows),
      publish,
      logger: { error: vi.fn() },
    });
    expect((await handler(cronRequest())).status).toBe(503);
    expect(publish).not.toHaveBeenCalled();
  });
});

describe('Marketplace Intelligence outbox SQL', () => {
  it('uses a private schema, RLS and postgres-only runtime privileges', () => {
    expect(migration).toContain('CREATE SCHEMA IF NOT EXISTS private');
    expect(migration).toContain('ENABLE ROW LEVEL SECURITY');
    expect(migration).toContain('FORCE ROW LEVEL SECURITY');
    expect(migration).toContain('GRANT SELECT, INSERT, UPDATE ON TABLE private.marketplace_intelligence_outbox TO postgres');
    expect(migration).toContain('GRANT EXECUTE ON FUNCTION private.enqueue_marketplace_intelligence_order_event() TO postgres');
    expect(migration).not.toMatch(/GRANT .* TO (PUBLIC|anon|authenticated|service_role)/i);
    expect(migration).not.toMatch(/SECURITY DEFINER/i);
  });

  it('captures order and inventory transitions inside database transactions', () => {
    expect(migration).toContain("'order.created'");
    expect(migration).toContain("'order.paid'");
    expect(migration).toContain("'order.cancelled'");
    expect(migration).toContain("'inventory.availability_changed'");
    expect(migration).toContain('AFTER INSERT OR UPDATE OF status, payment_status');
    expect(migration).toContain('AFTER INSERT OR UPDATE OF on_hand_quantity, reserved_quantity');
    expect(migration).toContain('NEW.is_test_data IS TRUE');
    expect(migration).toContain('NEW.test_batch_id IS NOT NULL');
    expect(migration).not.toContain('customer_phone');
    expect(migration).not.toContain('delivery_address');
    expect(migration).not.toContain('payment_reference');
  });
});
