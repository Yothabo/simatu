import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  connect: vi.fn(),
  query: vi.fn(),
  release: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { connect: mocks.connect, query: vi.fn() };
    }
  },
}));

vi.mock('../../netlify/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));

import marketplaceOrders from '../../netlify/functions/marketplace-orders.mjs';

const adminId = '123e4567-e89b-42d3-a456-426614174000';
const orderId = '223e4567-e89b-42d3-a456-426614174000';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_DB_URL', 'postgres://test');
  mocks.requireAdmin.mockResolvedValue({
    id: adminId,
    email: 'platform-admin@example.test',
    role: 'super_admin',
  });
  mocks.connect.mockResolvedValue({
    query: mocks.query,
    release: mocks.release,
  });
});

describe('marketplace order state audit attribution', () => {
  it('sets the authenticated administrator identity transaction-locally before state changes', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // audit actor context
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          payment_status: 'unpaid',
          status: 'pending',
          reservation_expires_at: null,
          reservation_expired: false,
        }],
      }) // current state
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          id: orderId,
          order_number: 'SM-261204-ABCDEF0123456789',
          status: 'confirmed',
          payment_status: 'unpaid',
        }],
      }) // state update
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // COMMIT

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: orderId, status: 'confirmed' }),
      },
    ));

    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[1][0]).toContain("set_config('app.actor_email'");
    expect(mocks.query.mock.calls[1][0]).toContain("set_config('app.actor_id'");
    expect(mocks.query.mock.calls[1][1]).toEqual([
      'platform-admin@example.test',
      adminId,
    ]);
    expect(mocks.release).toHaveBeenCalledOnce();
  });

  it('refuses to mark an unpaid order paid without a complete verification attestation', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // audit actor context
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          payment_status: 'unpaid',
          status: 'pending',
          subtotal: '250.00',
          reservation_expires_at: new Date(Date.now() + 60_000).toISOString(),
          reservation_expired: false,
        }],
      }) // current order state
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // ROLLBACK

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: orderId,
          status: 'confirmed',
          payment_status: 'paid',
        }),
      },
    ));

    expect(response.status).toBe(400);
    expect(mocks.query.mock.calls.some(([sql]) =>
      String(sql).includes('INSERT INTO public.marketplace_payment_verifications'),
    )).toBe(false);
    expect(mocks.query.mock.calls.some(([sql]) =>
      String(sql).includes('UPDATE public.marketplace_orders'),
    )).toBe(false);
    expect(mocks.query).toHaveBeenLastCalledWith('ROLLBACK');
  });

  it('records the verifier and exact amount before committing a paid transition', async () => {
    const verificationId = '323e4567-e89b-42d3-a456-426614174000';
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // audit actor context
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          payment_status: 'unpaid',
          status: 'pending',
          subtotal: '250.00',
          reservation_expires_at: null,
          reservation_expired: false,
        }],
      }) // current order state
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: verificationId }] }) // immutable verification record
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // verification id for audit trigger
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          id: orderId,
          order_number: 'SM-261204-ABCDEF0123456789',
          status: 'confirmed',
          payment_status: 'paid',
        }],
      }) // state update
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // reservations
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ count: 0 }] }) // order items
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // discovery lines
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // COMMIT

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: orderId,
          status: 'confirmed',
          payment_status: 'paid',
          payment_verification: {
            payment_method: 'bank_transfer',
            transaction_reference: 'BANK-REF-123',
            verified_amount: '250.00',
            verification_note: 'Matched the cleared bank statement entry.',
            confirmed_against_authoritative_record: true,
          },
        }),
      },
    ));

    expect(response.status).toBe(200);
    const verificationCall = mocks.query.mock.calls.find(([sql]) =>
      String(sql).includes('INSERT INTO public.marketplace_payment_verifications'),
    );
    expect(verificationCall?.[1]).toEqual([
      orderId,
      'bank_transfer',
      'BANK-REF-123',
      '250.00',
      'Matched the cleared bank statement entry.',
      adminId,
      'platform-admin@example.test',
    ]);
    expect(mocks.query.mock.calls.some(([sql, values]) =>
      String(sql).includes("set_config('app.payment_verification_id'") &&
      values?.[0] === verificationId,
    )).toBe(true);
  });


  it('refuses to mark a paid order refunded without verified refund evidence', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // audit actor context
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          payment_status: 'paid',
          status: 'confirmed',
          subtotal: '250.00',
          reservation_expires_at: null,
          reservation_expired: false,
        }],
      }) // current order state
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // ROLLBACK

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: orderId,
          status: 'cancelled',
          payment_status: 'refunded',
        }),
      },
    ));

    expect(response.status).toBe(400);
    expect(mocks.query.mock.calls.some(([sql]) =>
      String(sql).includes('INSERT INTO public.marketplace_refund_verifications'),
    )).toBe(false);
    expect(mocks.query.mock.calls.some(([sql]) =>
      String(sql).includes('UPDATE public.marketplace_orders'),
    )).toBe(false);
  });

  it('records the verified refund and its administrator before closing the payment', async () => {
    const refundVerificationId = '423e4567-e89b-42d3-a456-426614174000';
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // audit actor context
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          payment_status: 'paid',
          status: 'confirmed',
          subtotal: '250.00',
          reservation_expires_at: null,
          reservation_expired: false,
        }],
      }) // current order state
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: refundVerificationId }] }) // refund verification record
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // refund verification id for audit trigger
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          id: orderId,
          order_number: 'SM-261204-ABCDEF0123456789',
          status: 'cancelled',
          payment_status: 'refunded',
        }],
      }) // state update
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // COMMIT

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: orderId,
          status: 'cancelled',
          payment_status: 'refunded',
          refund_verification: {
            payment_method: 'bank_transfer',
            transaction_reference: 'REFUND-REF-123',
            verified_amount: '250.00',
            verification_note: 'Matched the completed outgoing bank transfer.',
            confirmed_against_authoritative_record: true,
          },
        }),
      },
    ));

    expect(response.status).toBe(200);
    const verificationCall = mocks.query.mock.calls.find(([sql]) =>
      String(sql).includes('INSERT INTO public.marketplace_refund_verifications'),
    );
    expect(verificationCall?.[1]).toEqual([
      orderId,
      'bank_transfer',
      'REFUND-REF-123',
      '250.00',
      'Matched the completed outgoing bank transfer.',
      adminId,
      'platform-admin@example.test',
    ]);
    expect(mocks.query.mock.calls.some(([sql, values]) =>
      String(sql).includes("set_config('app.refund_verification_id'") &&
      values?.[0] === refundVerificationId,
    )).toBe(true);
  });

});
