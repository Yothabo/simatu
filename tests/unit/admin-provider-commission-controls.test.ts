import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  query: vi.fn(),
  connect: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() { return { query: mocks.query, connect: mocks.connect }; }
  },
}));
vi.mock('../../server/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));
vi.mock('../../server/functions/_shared/marketplace-db-ssl.mjs', () => ({
  marketplaceDbSsl: () => undefined,
  runtimeDatabaseUrl: () => 'postgres://test',
}));

import adminProviderNetwork from '../../server/functions/admin-provider-network.mjs';

const adminId = '11111111-1111-4111-8111-111111111111';
const otherAdminId = '22222222-2222-4222-8222-222222222222';
const policyId = '33333333-3333-4333-8333-333333333333';
const providerId = '44444444-4444-4444-8444-444444444444';
const bookingId = '55555555-5555-4555-8555-555555555555';

function request(body: unknown) {
  return new Request('https://simatu.test/api/admin-provider-network', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue({ id: adminId, role: 'super_admin', store_id: null });
});

describe('provider commission administration controls', () => {
  it('rejects direct commission policy activation', async () => {
    const response = await adminProviderNetwork(request({
      action: 'set_commission_policy', policyName: 'Draft policy',
      commissionBasisPoints: 1000, effectiveFrom: '2027-01-01T00:00:00Z', isActive: true,
    }));
    expect(response.status).toBe(409);
    expect(mocks.query).not.toHaveBeenCalled();
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('creates commission policies inactive and requiring independent approval', async () => {
    mocks.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: policyId, is_active: false }] });
    const response = await adminProviderNetwork(request({
      action: 'set_commission_policy', policyName: 'Draft policy',
      commissionBasisPoints: 1000, effectiveFrom: '2027-01-01T00:00:00Z', isActive: false,
    }));
    const payload = await response.json();
    expect(response.status).toBe(201);
    expect(payload.approval_required).toBe(true);
    expect(mocks.query.mock.calls[0][0]).toContain('VALUES ($1,$2,$3,$4,FALSE,$5)');
  });

  it('prevents an administrator from approving their own commission policy', async () => {
    const client = { query: vi.fn(), release: vi.fn() };
    client.query.mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{
        id: policyId, created_by: adminId, effective_from: new Date('2027-01-01T00:00:00Z'),
        effective_until: null, is_active: false,
      }] })
      .mockResolvedValueOnce({ rows: [] });
    mocks.connect.mockResolvedValue(client);
    const response = await adminProviderNetwork(request({ action: 'approve_commission_policy', policyId }));
    expect(response.status).toBe(403);
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalledOnce();
  });

  it('requires a distinct administrator and records explicit approval before policy activation', async () => {
    const client = { query: vi.fn(), release: vi.fn() };
    client.query.mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{
        id: policyId, created_by: otherAdminId, effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_until: null, is_active: false,
      }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    mocks.connect.mockResolvedValue(client);
    const response = await adminProviderNetwork(request({ action: 'approve_commission_policy', policyId }));
    expect(response.status).toBe(200);
    expect(client.query.mock.calls[2][0]).toContain('SET is_active=FALSE');
    expect(client.query.mock.calls[3][0]).toContain('SET is_active=TRUE');
    expect(client.query.mock.calls[4][0]).toContain('provider_commission_policy_approvals');
    expect(client.query).toHaveBeenCalledWith('COMMIT');
  });

  it('blocks customer-favourable and partial dispute outcomes pending explicit commission policy', async () => {
    const response = await adminProviderNetwork(request({
      action: 'resolve_booking_dispute', bookingId, outcome: 'customer_favourable',
      idempotencyKey: 'dispute-resolution-0001',
    }));
    expect(response.status).toBe(409);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('issues provider statements through the deterministic database snapshot function', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ statement_id: policyId }] });
    const response = await adminProviderNetwork(request({
      action: 'issue_commission_statement', providerId, year: 2027, month: 1,
    }));
    const payload = await response.json();
    expect(response.status).toBe(201);
    expect(payload.statementId).toBe(policyId);
    expect(mocks.query.mock.calls[0][0]).toContain('issue_provider_commission_statement');
  });

  it('creates an adjustment request without directly mutating provider balance', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ id: policyId, provider_id: providerId }] });
    const response = await adminProviderNetwork(request({
      action: 'request_commission_adjustment', providerId, direction: 'credit',
      amountMinor: 2500, reason: 'Verified duplicate commission debit correction',
      evidenceReference: 'audit-case-2026-001',
    }));
    expect(response.status).toBe(201);
    expect(mocks.query.mock.calls[0][0]).toContain('provider_commission_adjustment_requests');
    expect(mocks.query.mock.calls[0][0]).not.toContain('UPDATE public.provider_commission_accounts');
  });

  it('prevents an adjustment requester from approving their own request', async () => {
    const client = { query: vi.fn(), release: vi.fn() };
    client.query.mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: policyId, requested_by: adminId }] })
      .mockResolvedValueOnce({ rows: [] });
    mocks.connect.mockResolvedValue(client);
    const response = await adminProviderNetwork(request({
      action: 'review_commission_adjustment', requestId: policyId, decision: 'approved',
    }));
    expect(response.status).toBe(403);
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  });

  it('posts an approved adjustment only through the ledger posting function', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ transaction_id: policyId }] });
    const response = await adminProviderNetwork(request({
      action: 'post_commission_adjustment', requestId: policyId,
    }));
    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][0]).toContain('post_provider_commission_adjustment');
  });

  it('records detailed internal cost evidence and requires an independent reviewer', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ id: policyId }] });
    const recorded = await adminProviderNetwork(request({
      action: 'record_commission_internal_cost', costCentre: 'infrastructure_operations',
      vendorName: 'Hosting supplier', description: 'Monthly compute invoice',
      amountMinor: 19900, incurredOn: '2026-12-01', evidenceReference: 'invoice-2026-12',
    }));
    expect(recorded.status).toBe(201);
    expect(mocks.query.mock.calls[0][0]).toContain('provider_commission_internal_costs');

    const client = { query: vi.fn(), release: vi.fn() };
    client.query.mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: policyId, recorded_by: adminId }] })
      .mockResolvedValueOnce({ rows: [] });
    mocks.connect.mockResolvedValue(client);
    const reviewed = await adminProviderNetwork(request({
      action: 'review_commission_internal_cost', costId: policyId, decision: 'approved',
    }));
    expect(reviewed.status).toBe(403);
  });

  it('records community fund movements and prevents self-approval', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ id: policyId }] });
    const recorded = await adminProviderNetwork(request({
      action: 'record_community_movement', movementType: 'outflow', amountMinor: 5000,
      programmeName: 'Skills development', recipientOrSupplier: 'Local training partner',
      purpose: 'Training materials for community programme', evidenceReference: 'receipt-2026-09',
    }));
    expect(recorded.status).toBe(201);
    expect(mocks.query.mock.calls[0][0]).toContain('provider_commission_community_movements');

    const client = { query: vi.fn(), release: vi.fn() };
    client.query.mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: policyId, recorded_by: adminId }] })
      .mockResolvedValueOnce({ rows: [] });
    mocks.connect.mockResolvedValue(client);
    const reviewed = await adminProviderNetwork(request({
      action: 'review_community_movement', movementId: policyId, decision: 'approved',
    }));
    expect(reviewed.status).toBe(403);
  });

  it('keeps top-up posting closed while legal/accounting activation is absent', async () => {
    const blocked = Object.assign(new Error('Provider top-up posting is disabled'), { code: '55000' });
    mocks.query.mockRejectedValueOnce(blocked);
    const response = await adminProviderNetwork(request({
      action: 'post_commission_topup', topupId: policyId,
    }));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain('disabled');
  });
});
