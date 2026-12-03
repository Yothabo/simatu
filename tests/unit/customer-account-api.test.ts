import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireVerifiedCustomer: vi.fn(),
  query: vi.fn(),
  connect: vi.fn(),
  clientQuery: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: mocks.query, connect: mocks.connect };
    }
  },
}));

vi.mock('../../netlify/functions/_shared/customer-auth.mjs', () => ({
  requireVerifiedCustomer: mocks.requireVerifiedCustomer,
  normalizeCustomerPhone: (value: string) => value.replace(/\D/g, ''),
}));

import customerAccount from '../../netlify/functions/customer-account.mjs';

const authUser = {
  id: '423e4567-e89b-42d3-a456-426614174000',
  phone: '+27821234567',
  phone_confirmed_at: '2026-12-03T10:00:00.000Z',
};
const customerId = '523e4567-e89b-42d3-a456-426614174000';
const orderId = '623e4567-e89b-42d3-a456-426614174000';

function makeRequest(method: string, body?: unknown) {
  return new Request('https://example.test/.netlify/functions/customer-account', {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireVerifiedCustomer.mockResolvedValue({ user: authUser, phone: '27821234567' });
  mocks.connect.mockResolvedValue({ query: mocks.clientQuery, release: vi.fn() });
});

describe('customer account API', () => {
  it('rejects requests without a verified customer session', async () => {
    mocks.requireVerifiedCustomer.mockResolvedValue({ error: 'Verify your phone number.', status: 403 });
    const response = await customerAccount(makeRequest('GET'));
    expect(response.status).toBe(403);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('rejects unsupported methods', async () => {
    const response = await customerAccount(makeRequest('DELETE'));
    expect(response.status).toBe(405);
    expect(mocks.requireVerifiedCustomer).not.toHaveBeenCalled();
  });

  it('does not create an identity when the verified phone does not match the guest order', async () => {
    mocks.clientQuery
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [{
        id: orderId, order_number: 'SM-031226-A1B2C3', customer_name: 'Test Customer',
        customer_phone: '27829999999', customer_id: null,
        subtotal: '250.00', status: 'pending', payment_status: 'unpaid',
      }] })
      .mockResolvedValueOnce({}); // ROLLBACK

    const response = await customerAccount(makeRequest('POST', {
      action: 'claim_marketplace_order',
      order_number: 'SM-031226-A1B2C3',
    }));
    const payload = await response.json();

    expect(response.status).toBe(403);
    expect(payload.error).toContain('does not match');
    expect(mocks.clientQuery).toHaveBeenCalledTimes(3);
  });

  it('links a guest order only after verified phone and order-reference checks', async () => {
    mocks.clientQuery
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [{
        id: orderId, order_number: 'SM-031226-A1B2C3', customer_name: 'Test Customer',
        customer_phone: '27821234567', customer_id: null,
        subtotal: '250.00', status: 'pending', payment_status: 'unpaid',
      }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: customerId, account_status: 'active' }] })
      .mockResolvedValueOnce({}) // profile creation
      .mockResolvedValueOnce({}) // profile display name seed
      .mockResolvedValueOnce({}) // audit insert
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // order link
      .mockResolvedValueOnce({}); // COMMIT

    const response = await customerAccount(makeRequest('POST', {
      action: 'claim_marketplace_order',
      order_number: 'SM-031226-A1B2C3',
    }));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.linked).toBe(true);
    expect(payload.order.order_number).toBe('SM-031226-A1B2C3');
    expect(mocks.clientQuery.mock.calls[2][1]).toEqual([authUser.id]);
    expect(mocks.clientQuery.mock.calls[4][1]).toEqual([customerId, 'Test Customer']);
    expect(mocks.clientQuery.mock.calls[5][1]).toEqual([customerId, authUser.id, orderId]);
    expect(mocks.clientQuery.mock.calls[6][1]).toEqual([customerId, orderId]);
  });

  it('does not allow a claimed order to be reassigned to another customer identity', async () => {
    mocks.clientQuery
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 1, rows: [{
        id: orderId, order_number: 'SM-031226-A1B2C3', customer_name: 'Test Customer',
        customer_phone: '27821234567', customer_id: '723e4567-e89b-42d3-a456-426614174000',
        subtotal: '250.00', status: 'pending', payment_status: 'unpaid',
      }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: customerId, account_status: 'active' }] })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({});

    const response = await customerAccount(makeRequest('POST', {
      action: 'claim_marketplace_order',
      order_number: 'SM-031226-A1B2C3',
    }));

    expect(response.status).toBe(409);
    expect(mocks.clientQuery.mock.calls.some(([sql]: [string]) => sql.includes('INSERT INTO public.customer_transaction_claims'))).toBe(false);
  });
});
