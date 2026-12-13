# Transactional Communications Architecture

## Pre-pilot operating decision

Simatu uses one Resend account configuration and one verified sender identity for local development and the integrated pilot. Do not introduce per-deployment sender domains or purchase a new domain for this purpose.

The shared backend adapter is `netlify/functions/_shared/resend-email.mjs`. Administrator invitation resend and marketplace order confirmation/receipt messages must use this adapter so that sender identity, API authentication, reply-to handling and delivery-result semantics remain consistent.

## Required environment variables

| Variable | Purpose |
|---|---|
| `RESEND_API_KEY` | Server-side Resend API credential. Never expose it to Vite or the browser. |
| `RESEND_FROM_EMAIL` | Verified sender identity in Resend, e.g. a display name and address on the verified domain. |
| `RESEND_REPLY_TO_EMAIL` | Optional reply-to address monitored by the support/operations team. |

Configure these values in local server environment and the existing Netlify Functions runtime environment. Use the same verified sender domain and identity for development and pilot. Do not commit real credentials or put them in `VITE_*` variables. The checked-in `.env.example` contains placeholders only.

Before enabling delivery, verify domain ownership and sender verification in the Resend account, confirm DNS records and sending status, and send a controlled test to an authorised mailbox. Code configuration alone does not prove domain verification or deliverability.

## Delivery semantics

- The shared adapter returns `not_configured` when the API key or sender identity is absent.
- Successful Resend API acceptance returns the provider message ID.
- Provider/network errors return a failed result; callers must not claim delivery.
- Marketplace order creation remains committed even if its confirmation email fails; delivery status is recorded for operational follow-up.
- Administrator invitation resend remains transactional: failure to send the replacement invitation rolls back the database changes and preserves the previous pending invitation.
- Do not log API keys, full message bodies, invitation links or customer contact details.

## Message ownership

- Administrator invitation and renewal messages use the established Store Administration email design in `admin-invitation-email.mjs`.
- Marketplace order confirmation and payment receipt messages use `marketplace-order-email.mjs`.
- Simulated payments must remain clearly identified as test-only, with an explicit statement that no funds were collected. A simulated receipt is not proof of a bank or card transaction.

## Pilot readiness checks

1. Confirm the Resend account/domain is verified.
2. Confirm the same `RESEND_FROM_EMAIL` is configured for local and pilot Netlify Functions.
3. Confirm `RESEND_API_KEY` is stored only as a server-side secret.
4. Confirm optional reply-to reaches a monitored mailbox.
5. Verify administrator invitation, invitation resend, pending order confirmation and simulated-payment receipt using controlled test recipients.
6. Confirm delivery IDs and failure states are recorded without exposing secrets.

This document does not authorise changing provider accounts, purchasing domains, enabling bulk marketing or sending unsolicited email.
