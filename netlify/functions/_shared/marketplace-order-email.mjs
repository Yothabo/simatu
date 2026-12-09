function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function money(value) {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
  }).format(Number(value || 0));
}

export function buildMarketplaceOrderEmail({ order, items, payment }) {
  const paid = order.payment_status === 'paid';
  const simulated = payment?.provider === 'simulated';
  const paymentProviderLabel = simulated
    ? 'Simulated test payment'
    : payment?.provider === 'stripe' ? 'Stripe' : 'Recorded payment';
  const paymentReference = payment?.reference || order.order_number;
  const subject = paid
    ? `Simatu order confirmed and payment receipt — ${order.order_number}`
    : `Simatu order received — ${order.order_number}`;
  const rows = items.map((item) => ({
    name: item.product_name,
    variant: item.variant_name || '',
    sku: item.sku,
    quantity: Number(item.quantity),
    total: money(item.line_total),
  }));
  const textLines = [
    'SIMATU MARKETPLACE',
    paid ? 'Order confirmation and payment receipt' : 'Order confirmation',
    `Order reference: ${order.order_number}`,
    `Customer: ${order.customer_name}`,
    ...rows.map((item) => `${item.name}${item.variant ? ` — ${item.variant}` : ''} | SKU ${item.sku} | Qty ${item.quantity} | ${item.total}`),
    `Order total: ${money(order.subtotal)}`,
    `Order status: ${order.status}`,
    `Payment status: ${order.payment_status}`,
    ...(paid ? [
      'PAYMENT RECEIPT',
      `Payment provider: ${paymentProviderLabel}`,
      `Payment amount: ${money(order.subtotal)}`,
      'Currency: ZAR',
      `Payment reference: ${paymentReference}`,
      `Provider result: ${payment?.status || order.payment_status}`,
    ] : []),
    ...(simulated ? ['TEST PAYMENT NOTICE: This payment was simulated for testing. No funds were collected. This is a record of a simulated checkout only, not proof of a bank transfer or card transaction.'] : []),
    'Delivery address:',
    order.delivery_address,
    'Thank you for shopping with Simatu.',
  ];
  const itemRows = rows.map((item) => `
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid #e8e8e5">
        <strong>${escapeHtml(item.name)}</strong>
        ${item.variant ? `<br><span style="color:#777;font-size:12px">${escapeHtml(item.variant)}</span>` : ''}
        <br><span style="color:#777;font-size:11px">SKU ${escapeHtml(item.sku)}</span>
      </td>
      <td align="center" style="padding:12px 6px;border-bottom:1px solid #e8e8e5">${item.quantity}</td>
      <td align="right" style="padding:12px 0;border-bottom:1px solid #e8e8e5;white-space:nowrap">${escapeHtml(item.total)}</td>
    </tr>`).join('');
  const paymentReceipt = paid
    ? `<div style="margin-top:22px;padding:18px;border:1px solid #e8e8e5"><p style="margin:0 0 12px;color:#777;font-size:11px;letter-spacing:1px;text-transform:uppercase">Payment receipt</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="padding:5px 0;color:#777">Provider</td><td align="right">${escapeHtml(paymentProviderLabel)}</td></tr><tr><td style="padding:5px 0;color:#777">Amount</td><td align="right"><strong>${escapeHtml(money(order.subtotal))}</strong></td></tr><tr><td style="padding:5px 0;color:#777">Currency</td><td align="right">ZAR</td></tr><tr><td style="padding:5px 0;color:#777">Reference</td><td align="right" style="overflow-wrap:anywhere">${escapeHtml(paymentReference)}</td></tr><tr><td style="padding:5px 0;color:#777">Provider result</td><td align="right">${escapeHtml(payment?.status || order.payment_status)}</td></tr></table></div>`
    : '';
  const paymentNotice = simulated
    ? '<p style="margin:20px 0;padding:14px;background:#fff4d6;color:#765400;font-size:13px;line-height:1.6"><strong>TEST PAYMENT — NOT A REAL TRANSACTION</strong><br>This payment was simulated for testing. No funds were collected. This receipt records a simulated checkout only; it is not proof of a bank transfer or card transaction.</p>'
    : '';
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#f4f4f2;color:#242424;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#fff">
<tr><td style="padding:28px 30px;border-bottom:3px solid #242424"><p style="margin:0 0 8px;color:#777;font-size:11px;letter-spacing:2px;font-weight:bold">SIMATU MARKETPLACE</p><h1 style="margin:0;font-size:25px">${paid ? 'Order confirmed' : 'Order received'}</h1></td></tr>
<tr><td style="padding:28px 30px">
<p style="margin:0 0 8px;color:#777;font-size:12px;text-transform:uppercase">Order reference</p>
<p style="margin:0 0 22px;font-size:19px;font-weight:bold;letter-spacing:.5px">${escapeHtml(order.order_number)}</p>
<p style="margin:0 0 20px;line-height:1.6">Hello ${escapeHtml(order.customer_name)}, ${paid ? 'your order has been confirmed and payment has been recorded.' : 'we have received your order. Payment is still pending.'}</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><thead><tr><th align="left" style="padding:8px 0;color:#777;font-size:11px;text-transform:uppercase">Item</th><th align="center" style="padding:8px 6px;color:#777;font-size:11px">Qty</th><th align="right" style="padding:8px 0;color:#777;font-size:11px">Total</th></tr></thead><tbody>${itemRows}</tbody></table>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px"><tr><td style="padding:8px 0;color:#777">Order total</td><td align="right" style="padding:8px 0;font-size:19px;font-weight:bold">${escapeHtml(money(order.subtotal))}</td></tr><tr><td style="padding:6px 0;color:#777">Order status</td><td align="right">${escapeHtml(order.status)}</td></tr><tr><td style="padding:6px 0;color:#777">Payment status</td><td align="right">${escapeHtml(order.payment_status)}</td></tr>${paid ? `<tr><td style="padding:6px 0;color:#777">Payment reference</td><td align="right">${escapeHtml(payment?.reference || order.order_number)}</td></tr>` : ''}</table>
${paymentReceipt}
${paymentNotice}
<div style="margin-top:22px;padding:16px;background:#f7f7f6"><p style="margin:0 0 6px;color:#777;font-size:11px;text-transform:uppercase">Delivery address</p><p style="margin:0;line-height:1.6;white-space:pre-line">${escapeHtml(order.delivery_address)}</p></div>
<p style="margin:24px 0 0;color:#777;font-size:12px;line-height:1.6">Keep this email and your order reference for your records. For assistance, contact Simatu support.</p>
</td></tr><tr><td style="padding:20px 30px;background:#242424;color:#fff"><p style="margin:0;font-size:12px;font-weight:bold">Simatu Marketplace</p><p style="margin:6px 0 0;color:#c7c7c7;font-size:11px">Order and payment notification</p></td></tr>
</table></td></tr></table></body></html>`;
  return { subject, html, text: textLines.join('\n\n') };
}

export async function sendMarketplaceOrderEmail({ order, items, payment }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) return { status: 'not_configured' };
  const message = buildMarketplaceOrderEmail({ order, items, payment });
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [order.customer_email],
        ...message,
        tags: [
          { name: 'type', value: 'marketplace-order-confirmation' },
          { name: 'order', value: order.order_number },
        ],
      }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.id) {
      return {
        status: 'failed',
        error: String(result?.message || result?.name || `Resend returned HTTP ${response.status}`).slice(0, 500),
      };
    }
    return { status: 'sent', id: result.id };
  } catch (error) {
    return {
      status: 'failed',
      error: String(error?.message || 'Email delivery failed.').slice(0, 500),
    };
  }
}
