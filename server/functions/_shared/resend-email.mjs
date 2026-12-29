const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const RESEND_TIMEOUT_MS = 10_000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getResendConfiguration(env = process.env) {
  const apiKey = typeof env.RESEND_API_KEY === 'string' ? env.RESEND_API_KEY.trim() : '';
  const from = typeof env.RESEND_FROM_EMAIL === 'string' ? env.RESEND_FROM_EMAIL.trim() : '';
  const replyTo = typeof env.RESEND_REPLY_TO_EMAIL === 'string'
    ? env.RESEND_REPLY_TO_EMAIL.trim()
    : '';

  if (!apiKey || !from) return null;
  return { apiKey, from, ...(replyTo ? { replyTo } : {}) };
}

export async function sendResendEmail({ to, subject, html, text, tags, idempotencyKey, configuration = getResendConfiguration() }) {
  if (!configuration?.apiKey?.trim() || !configuration?.from?.trim()) {
    return { status: 'not_configured' };
  }

  if (
    !Array.isArray(to)
    || to.length === 0
    || to.some(address => typeof address !== 'string' || !EMAIL_PATTERN.test(address.trim()))
  ) {
    return { status: 'failed', error: 'A valid email recipient is required.' };
  }

  if (
    typeof subject !== 'string'
    || !subject.trim()
    || /[\r\n]/.test(subject)
    || typeof html !== 'string'
    || !html.trim()
  ) {
    return { status: 'failed', error: 'A valid email subject and HTML body are required.' };
  }

  const payload = {
    from: configuration.from.trim(),
    to: to.map(address => address.trim()),
    subject: subject.trim(),
    html,
    ...(typeof text === 'string' && text ? { text } : {}),
    ...(configuration.replyTo?.trim() ? { reply_to: configuration.replyTo.trim() } : {}),
    ...(Array.isArray(tags) && tags.length ? { tags } : {}),
  };

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + configuration.apiKey.trim(),
        'Content-Type': 'application/json',
        ...(typeof idempotencyKey === 'string' && idempotencyKey.trim() ? { 'Idempotency-Key': idempotencyKey.trim() } : {}),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    });
    const result = await response.json().catch(() => null);

    if (!response.ok || typeof result?.id !== 'string' || !result.id.trim()) {
      return { status: 'failed', error: 'Resend email delivery failed.' };
    }

    return { status: 'sent', id: result.id };
  } catch {
    // Do not expose provider/network exception details or request metadata to callers.
    return { status: 'failed', error: 'Resend email delivery failed.' };
  }
}
