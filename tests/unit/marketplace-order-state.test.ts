import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { connect: vi.fn(), query: vi.fn() };
    }
  },
}));

vi.mock('../../netlify/functions/_shared/auth.mjs', () => ({
  requireAdmin: vi.fn(),
}));

import {
  config as marketplaceOrderConfig,
  canTransitionMarketplaceOrder,
  canTransitionMarketplacePayment,
  normalizeMarketplacePaymentVerification,
  simulatedPaymentEnabled,
} from '../../netlify/functions/marketplace-orders.mjs';

afterEach(() => vi.unstubAllEnvs());

describe('marketplace order state machine', () => {
  it('binds its IP rate limit to the public checkout API path', () => {
    expect(marketplaceOrderConfig.path).toBe('/api/marketplace-orders');
    expect(marketplaceOrderConfig.rateLimit).toMatchObject({ aggregateBy: 'ip', windowSize: 60, windowLimit: 10 });
  });

  it('allows only forward order workflow transitions and cancellation', () => {
    expect(canTransitionMarketplaceOrder('pending', 'confirmed')).toBe(true);
    expect(canTransitionMarketplaceOrder('confirmed', 'processing')).toBe(true);
    expect(canTransitionMarketplaceOrder('processing', 'shipped')).toBe(true);
    expect(canTransitionMarketplaceOrder('shipped', 'delivered')).toBe(true);
    expect(canTransitionMarketplaceOrder('pending', 'cancelled')).toBe(true);
    expect(canTransitionMarketplaceOrder('confirmed', 'cancelled')).toBe(true);
  });

  it('rejects backward transitions and changes to terminal order states', () => {
    expect(canTransitionMarketplaceOrder('delivered', 'processing')).toBe(false);
    expect(canTransitionMarketplaceOrder('cancelled', 'pending')).toBe(false);
    expect(canTransitionMarketplaceOrder('shipped', 'confirmed')).toBe(false);
    expect(canTransitionMarketplaceOrder('pending', 'delivered')).toBe(false);
  });

  it('allows payment confirmation only from unpaid or pending states', () => {
    expect(canTransitionMarketplacePayment('unpaid', 'pending')).toBe(true);
    expect(canTransitionMarketplacePayment('unpaid', 'paid')).toBe(true);
    expect(canTransitionMarketplacePayment('pending', 'paid')).toBe(true);
    expect(canTransitionMarketplacePayment('pending', 'failed')).toBe(true);
    expect(canTransitionMarketplacePayment('paid', 'refunded')).toBe(true);
  });

  it('makes failed and refunded payment states terminal', () => {
    expect(canTransitionMarketplacePayment('failed', 'paid')).toBe(false);
    expect(canTransitionMarketplacePayment('refunded', 'paid')).toBe(false);
    expect(canTransitionMarketplacePayment('paid', 'failed')).toBe(false);
    expect(canTransitionMarketplacePayment('unpaid', 'refunded')).toBe(false);
  });


  it('normalizes an authoritative payment verification for the exact order total', () => {
    expect(normalizeMarketplacePaymentVerification({
      payment_method: 'bank_transfer',
      transaction_reference: 'BANK-REF-123',
      verified_amount: '1250.50',
      verification_note: 'Matched the cleared bank statement entry.',
      confirmed_against_authoritative_record: true,
    }, '1250.50')).toEqual({
      paymentMethod: 'bank_transfer',
      transactionReference: 'BANK-REF-123',
      verifiedAmount: '1250.50',
      verificationNote: 'Matched the cleared bank statement entry.',
    });
  });

  it('rejects payment attestations with mismatched amounts or missing independent verification', () => {
    const base = {
      payment_method: 'bank_transfer',
      transaction_reference: 'BANK-REF-123',
      verified_amount: '1250.50',
      verification_note: 'Matched the cleared bank statement entry.',
      confirmed_against_authoritative_record: true,
    };
    expect(normalizeMarketplacePaymentVerification(base, '1250.51')).toBeNull();
    expect(normalizeMarketplacePaymentVerification({
      ...base,
      confirmed_against_authoritative_record: false,
    }, '1250.50')).toBeNull();
    expect(normalizeMarketplacePaymentVerification({
      ...base,
      verified_amount: '1e3',
    }, '1250.50')).toBeNull();
  });

  it('enables simulated payment only with explicit non-production opt-in', () => {
    vi.stubEnv('MARKETPLACE_PAYMENT_PROVIDER', 'simulated');
    vi.stubEnv('MARKETPLACE_ALLOW_SIMULATED_PAYMENTS', 'true');
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(simulatedPaymentEnabled()).toBe(true);

    vi.stubEnv('VERCEL_ENV', 'production');
    expect(simulatedPaymentEnabled()).toBe(false);

    vi.stubEnv('VERCEL_ENV', 'preview');
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'production');
    expect(simulatedPaymentEnabled()).toBe(false);

    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_ALLOW_SIMULATED_PAYMENTS', 'false');
    expect(simulatedPaymentEnabled()).toBe(false);
  });

  it('treats a repeated status as idempotent', () => {
    expect(canTransitionMarketplaceOrder('confirmed', 'confirmed')).toBe(true);
    expect(canTransitionMarketplacePayment('paid', 'paid')).toBe(true);
  });
});
