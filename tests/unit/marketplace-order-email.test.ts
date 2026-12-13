import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildMarketplaceOrderEmail,
  sendMarketplaceOrderEmail,
} from '../../netlify/functions/_shared/marketplace-order-email.mjs';

const order = {
  order_number: 'SM-091226-ABCDEF1234567890',
  customer_name: 'Test Customer',
  customer_email: 'customer@example.com',
  delivery_address: '12 Test Road, Johannesburg',
  subtotal: '249.98',
  status: 'confirmed',
  payment_status: 'paid',
};

const items = [{
  product_name: 'Sample Pharmacy Product',
  variant_name: '',
  sku: 'SIM-PHARM-TEST-001',
  quantity: 2,
  line_total: '249.98',
}];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('marketplace order confirmation email', () => {
  it('builds a detailed receipt and clearly identifies simulated payment', () => {
    const message = buildMarketplaceOrderEmail({
      order,
      items,
      payment: { provider: 'simulated', reference: 'SIM-TEST-123' },
    });

    expect(message.subject).toContain(order.order_number);
    expect(message.text).toContain('SIMATU COOPERATIVE');
    expect(message.text).toContain('Marketplace orders');
    expect(message.html).toContain('max-width:560px');
    expect(message.html).toContain('background:#f4f4f2');
    expect(message.html).toContain('border-bottom:3px solid #343434');
    expect(message.html).toContain('Simatu Cooperative');
    expect(message.subject).toContain('payment receipt');
    expect(message.text).toContain('PAYMENT RECEIPT');
    expect(message.text).toContain('Payment provider: Simulated test payment');
    expect(message.text).toContain('Payment amount:');
    expect(message.text).toContain('Currency: ZAR');
    expect(message.text).toContain('Payment reference: SIM-TEST-123');
    expect(message.text).toContain('Sample Pharmacy Product');
    expect(message.text).toContain('R');
    expect(message.text).toContain('TEST PAYMENT NOTICE');
    expect(message.text).toContain('No funds were collected');
    expect(message.html).toContain('Payment receipt');
    expect(message.html).toContain('Simulated test payment');
    expect(message.html).toContain('SIM-TEST-123');
    expect(message.html).toContain('NOT A REAL TRANSACTION');
    expect(message.html).toContain('background:#242424');
  });

  it('does not claim an email was sent when Resend is not configured', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    await expect(sendMarketplaceOrderEmail({ order, items, payment: null }))
      .resolves.toEqual({ status: 'not_configured' });
  });

  it('records the Resend message identifier on successful delivery', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test_key');
    vi.stubEnv('RESEND_FROM_EMAIL', 'Simatu <orders@example.com>');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'resend-message-123' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendMarketplaceOrderEmail({
      order: { ...order, payment_status: 'unpaid', status: 'pending' },
      items,
      payment: null,
    })).resolves.toEqual({ status: 'sent', id: 'resend-message-123' });

    const [, options] = fetchMock.mock.calls[0];
    expect(options.headers.Authorization).toBe('Bearer re_test_key');
    expect(JSON.parse(options.body).to).toEqual([order.customer_email]);
  });

  it('returns a generic delivery failure when Resend rejects the message', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test_key');
    vi.stubEnv('RESEND_FROM_EMAIL', 'Simatu <orders@example.com>');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      json: async () => ({ message: 'Recipient is not allowed.' }),
    }));

    await expect(sendMarketplaceOrderEmail({ order, items, payment: null }))
      .resolves.toEqual({ status: 'failed', error: 'Resend email delivery failed.' });
  });
});
