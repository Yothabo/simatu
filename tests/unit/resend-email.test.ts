import { afterEach, describe, expect, it, vi } from 'vitest';
import { getResendConfiguration, sendResendEmail } from '../../server/functions/_shared/resend-email.mjs';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('shared Resend email delivery', () => {
  it('uses one configured sender identity and optional reply-to', () => {
    expect(getResendConfiguration({
      RESEND_API_KEY: ' re_test_key ',
      RESEND_FROM_EMAIL: ' Simatu <orders@example.com> ',
      RESEND_REPLY_TO_EMAIL: ' support@example.com ',
    })).toEqual({
      apiKey: 're_test_key',
      from: 'Simatu <orders@example.com>',
      replyTo: 'support@example.com',
    });
  });

  it('does not configure delivery when either required sender setting is absent', () => {
    expect(getResendConfiguration({ RESEND_API_KEY: 're_test_key' })).toBeNull();
    expect(getResendConfiguration({ RESEND_FROM_EMAIL: 'Simatu <orders@example.com>' })).toBeNull();
  });

  it('sends all transactional messages through the same sender configuration with a bounded request', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test_key');
    vi.stubEnv('RESEND_FROM_EMAIL', 'Simatu <orders@example.com>');
    vi.stubEnv('RESEND_REPLY_TO_EMAIL', 'support@example.com');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'resend-shared-123' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendResendEmail({
      to: [' customer@example.com '],
      subject: ' Order received ',
      html: '<p>Order received</p>',
      text: 'Order received',
    })).resolves.toEqual({ status: 'sent', id: 'resend-shared-123' });

    const [url, options] = fetchMock.mock.calls[0];
    const payload = JSON.parse(options.body);
    expect(url).toBe('https://api.resend.com/emails');
    expect(options.headers.Authorization).toBe('Bearer re_test_key');
    expect(payload.from).toBe('Simatu <orders@example.com>');
    expect(payload.reply_to).toBe('support@example.com');
    expect(payload.to).toEqual(['customer@example.com']);
    expect(payload.subject).toBe('Order received');
    expect(options.signal).toBeInstanceOf(AbortSignal);
    expect(options.signal.aborted).toBe(false);
  });

  it('forwards a stable idempotency key to the Resend API', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'resend-idempotent-123' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendResendEmail({
      to: ['customer@example.com'],
      subject: 'Order received',
      html: '<p>Order received</p>',
      idempotencyKey: 'marketplace-order-confirmation/123e4567-e89b-42d3-a456-426614174000',
      configuration: { apiKey: 're_test_key', from: 'Simatu <orders@example.com>' },
    })).resolves.toEqual({ status: 'sent', id: 'resend-idempotent-123' });

    expect(fetchMock.mock.calls[0][1].headers['Idempotency-Key'])
      .toBe('marketplace-order-confirmation/123e4567-e89b-42d3-a456-426614174000');
  });

  it('rejects malformed recipients and header-injection subjects before making a request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const message = {
      subject: 'Order received',
      html: '<p>Order received</p>',
      configuration: { apiKey: 're_test_key', from: 'Simatu <orders@example.com>' },
    };

    await expect(sendResendEmail({ ...message, to: [] })).resolves.toMatchObject({ status: 'failed' });
    await expect(sendResendEmail({ ...message, to: ['not-an-email'] })).resolves.toMatchObject({ status: 'failed' });
    await expect(sendResendEmail({ ...message, to: ['customer@example.com'], subject: 'Order\nBcc: attacker@example.com' })).resolves.toMatchObject({ status: 'failed' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns an explicit unconfigured result without sending', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(sendResendEmail({
      to: ['customer@example.com'],
      subject: 'Order received',
      html: '<p>Order received</p>',
    })).resolves.toEqual({ status: 'not_configured' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not expose provider response details when delivery is rejected', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ message: 'Private recipient and provider diagnostic details' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendResendEmail({
      to: ['customer@example.com'],
      subject: 'Order received',
      html: '<p>Order received</p>',
      configuration: { apiKey: 're_test_key', from: 'Simatu <orders@example.com>' },
    })).resolves.toEqual({ status: 'failed', error: 'Resend email delivery failed.' });
  });

  it('does not expose network exception details', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('request failed with private diagnostic data'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendResendEmail({
      to: ['customer@example.com'],
      subject: 'Order received',
      html: '<p>Order received</p>',
      configuration: { apiKey: 're_test_key', from: 'Simatu <orders@example.com>' },
    })).resolves.toEqual({ status: 'failed', error: 'Resend email delivery failed.' });
  });
});
