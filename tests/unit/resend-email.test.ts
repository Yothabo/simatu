import { afterEach, describe, expect, it, vi } from 'vitest';
import { getResendConfiguration, sendResendEmail } from '../../netlify/functions/_shared/resend-email.mjs';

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

  it('sends all transactional messages through the same sender configuration', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test_key');
    vi.stubEnv('RESEND_FROM_EMAIL', 'Simatu <orders@example.com>');
    vi.stubEnv('RESEND_REPLY_TO_EMAIL', 'support@example.com');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'resend-shared-123' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendResendEmail({
      to: ['customer@example.com'],
      subject: 'Order received',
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
  });

  it('rejects invalid recipients before making a network request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(sendResendEmail({
      to: [],
      subject: 'Order received',
      html: '<p>Order received</p>',
      configuration: { apiKey: 're_test_key', from: 'Simatu <orders@example.com>' },
    })).resolves.toMatchObject({ status: 'failed' });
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
});
