const RESEND_ENDPOINT = 'https://api.resend.com/emails';

export function getResendConfiguration(env = process.env) {
  const apiKey = typeof env.RESEND_API_KEY === 'string' ? env.RESEND_API_KEY.trim() : '';
  const from = typeof env.RESEND_FROM_EMAIL === 'string' ? env.RESEND_FROM_EMAIL.trim() : '';
  const replyTo = typeof env.RESEND_REPLY_TO_EMAIL === 'string'
    ? env.RESEND_REPLY_TO_EMAIL.trim()
    : '';

  if (!apiKey || !from) return null;
  return { apiKey, from, ...(replyTo ? { replyTo } : {}) };
}

export async function sendResendEmail({ to, subject, html, text, tags, configuration = getResendConfiguration() }) {
  if (!configuration) return { status: 'not_configured' };
  if (!Array.isArray(to) || to.length === 0 || to.some(address => typeof address !== 'string' || !address.trim())) {
    return { status: 'failed', error: 'A valid email recipient is required.' };
  }
  if (typeof subject !== 'string' || !subject.trim() || typeof html !== 'string' || !html.trim()) {
    return { status: 'failed', error: 'A valid email subject and HTML body are required.' };
  }

  const payload = {
    from: configuration.from,
    to,
    subject,
    html,
    ...(typeof text === 'string' && text ? { text } : {}),
    ...(configuration.replyTo ? { reply_to: configuration.replyTo } : {}),
    ...(Array.isArray(tags) && tags.length ? { tags } : {}),
  };

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + configuration.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.id) {
      return {
        status: 'failed',
        error: String(result?.message || result?.name || 'Resend email delivery failed.').slice(0, 500),
      };
    }
    return { status: 'sent', id: result.id };
  } catch (error) {
    return {
      status: 'failed',
      error: String(error?.message || 'Resend email delivery failed.').slice(0, 500),
    };
  }
}
