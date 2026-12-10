# Marketplace Checkout, Payment and Order Email

## Purchase lifecycle

The marketplace checkout endpoint is responsible for the real order lifecycle:

1. Validate the customer's name, email, phone number and delivery address.
2. Re-read each product and price from the database; never trust client-supplied prices.
3. Enforce product publication, pharmaceutical sale eligibility and variant selection.
4. Lock stock balances and create an order plus item snapshots.
5. Reserve stock inside the same database transaction.
6. In explicitly enabled non-production test mode, record an immutable simulated payment attempt, mark the order paid/confirmed, commit the reserved stock and update purchase discovery metrics.
7. Commit the order transaction.
8. Send an order confirmation / receipt through Resend and persist the delivery outcome.

Order and stock changes are database-backed. A simulated payment is the only simulated part of the purchase flow.

## Non-production simulated payment

Set these environment variables only on the Simatu Beta deployment:

- `MARKETPLACE_ENVIRONMENT=beta`
- `MARKETPLACE_PAYMENT_PROVIDER=simulated`
- `MARKETPLACE_ALLOW_SIMULATED_PAYMENTS=true`
- `MARKETPLACE_PAYMENT_TEST_BATCH_ID=marketplace-payment-simulation`

Netlify labels the Beta site's configured deployment branch as its own `production` context, so the application uses the explicit `MARKETPLACE_ENVIRONMENT=beta` value instead of relying on Netlify's `CONTEXT`. The Beta and Vercel Production deployments may use the same Supabase project. Isolation is enforced by the server-side provider gate: all four conditions must hold (`MARKETPLACE_ENVIRONMENT=beta`, `MARKETPLACE_PAYMENT_PROVIDER=simulated`, `MARKETPLACE_ALLOW_SIMULATED_PAYMENTS=true`, and `VERCEL_ENV` must not be `production`). Vercel Production refuses simulated payments even if a shared database is used. The simulated payment is recorded in `marketplace_payment_attempts`, uses a `SIM-` reference and is marked as test data. Only this explicitly enabled provider path may mark an order as test data; the legacy `MARKETPLACE_TEST_MODE` and `MARKETPLACE_TEST_BATCH_ID` checkout bypasses are not supported. Public discovery excludes products marked `is_test_data=true` by default. The matching synthetic batch is exposed to Beta public discovery only when the explicit simulated-payment gate passes and its `test_batch_id` exactly matches `MARKETPLACE_PAYMENT_TEST_BATCH_ID` (default: `marketplace-payment-simulation`). Vercel Production and non-Beta public discovery always exclude it. Test products cannot be purchased with manual or Stripe payment providers. Legacy `MARKETPLACE_TEST_MODE` and `MARKETPLACE_TEST_BATCH_ID` bypasses remain unsupported. The database payment guard only accepts the simulated path for an order explicitly marked as test data. The Resend email includes a payment receipt section with provider, amount, currency, payment reference and provider result, and clearly states that no money was collected.

Do not enable the simulated provider gate on Vercel Production. The `stripe` provider selection currently fails closed until the Stripe intent, webhook signature verification, idempotency and reconciliation implementation is complete.

## Resend order confirmations

The marketplace order email reuses the established Simatu Cooperative store-administration email design system: the `SIMATU COOPERATIVE` masthead, warm `#f4f4f2` page background, white 560px email panel, Arial/Helvetica typography, 3px charcoal brand rule, structured pale information panels, and charcoal footer. Marketplace messages use the cooperative identity rather than assigning a product order to a storefront. The order-specific content remains distinct and includes the order reference, item lines, totals, delivery details and payment receipt. Both HTML and plain-text alternatives are generated.

The order confirmation function uses the existing server-side Resend integration:

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`

The sender domain must be verified in Resend. The customer's email is captured at checkout and stored with the order. The email includes the order reference, line items, quantities, SKU values, order total, payment status, payment reference where applicable and delivery address.

The email send is attempted after the order transaction commits. A Resend failure does not roll back a valid order; it is recorded as `failed` or `not_configured` on the order and surfaced in the checkout confirmation UI. A successful delivery records the Resend message ID and sent timestamp.

A simulated-payment email is a test receipt, not evidence of a bank transfer or card settlement. A real Stripe receipt must only be sent after a verified Stripe webhook confirms the exact amount and currency.

## Simulated refunds for test orders

The admin order detail view exposes **Record simulated full refund** only when the order is explicitly marked as test data, its payment status is paid, and its fulfilment status is delivered. The server independently checks the test-order flag and all simulated-payment environment gates; a client flag alone cannot authorize a refund. Real paid orders never use this path.

The operation creates an immutable row in `marketplace_refund_attempts`, uses a `SIM-REFUND-` reference, marks the attempt as test data, and transitions the payment status to refunded. It supports a delivered order without rewriting its delivery status. Real orders continue to require the immutable administrator refund verification record and a matching full refund amount.

A simulated refund does not transfer funds and does not automatically restock inventory. A physical return must be inspected and accepted through a separate return/restock workflow before stock is increased. The refund-attempt schema migration has been applied to the connected shared Supabase project. Database records still require both an explicitly test-marked order and a successful simulated refund attempt; the application additionally enforces the Beta-only provider gate.

## Operational prerequisites and limits

- `SUPABASE_DB_RUNTIME_URL` must point to the configured shared Supabase project. Netlify Beta and Vercel Production may share that database; simulated payment/refund operations remain blocked unless the explicit Beta-only application gate passes.
- Keep Resend and database credentials in server-side environment variables only.
- Product prices and catalogue details are sourced from the database at checkout.
- Pharmaceutical products continue to pass the shared sale-eligibility predicate. Unreviewed or restricted products must not be made purchasable by bypassing that predicate.
- Production inventory is only genuinely available when opening quantities have been reconciled against supplier-confirmed stock. Synthetic test products may use explicitly test-marked opening balances; those quantities are not physical stock and must never be copied to production listings.
- Re-runnable synthetic screen fixtures live in `database/fixtures/simatu-screen-test-data.sql`. They use invalid test email domains, unmistakable test names/order references, test batch flags, unpublished service drafts and products exposed only through the gated Beta discovery API. The fixture includes historical test order/payment/refund snapshots, isolated synthetic customer directory records and synthetic provider booking lifecycle rows for admin and analytics screens; no real funds, authenticated customer accounts, service fulfilment or emails are created.
- The current checkout endpoint supports guest orders. Optional customer profile activation remains a separate phone-verified claim flow.
- Stripe is a future provider adapter; do not mark an order paid based on a browser callback or client-supplied payment reference.


## Shared-database test fixture visibility

After the visibility-filtering code is deployed, Beta admin APIs display the `marketplace-payment-simulation` fixture batch when `MARKETPLACE_ENVIRONMENT=beta` and the runtime is not Vercel Production. Vercel Production admin APIs filter synthetic products, orders, inventory movements, provider services and fixture-only category approvals from their screens and analytics. Beta public discovery and product popularity metrics use only the matching synthetic product/order batch while the simulated-payment gate is enabled; Production and non-Beta public discovery exclude test products and their sales metrics. Provider service listings remain draft. This allows Beta screen testing against the shared database without synthetic records appearing in Production reporting.


Production visibility filters are implemented on `codex/simatu-work`; they take effect in Vercel Production only after this code is deployed there. Do not merge or deploy to `main` without explicit authorization.

## Synthetic customer and provider booking fixtures

The provider booking migration is `database/migrations/20261210_001_provider_service_bookings_and_test_customers.sql`. It creates a provider-owned booking table with a composite service/store foreign key and a separate synthetic-only customer directory. Synthetic customers use the reserved `example.invalid` email domain and are never inserted into `auth.users` or `customer_accounts`; they cannot sign in or claim a real customer account.

The fixture file now seeds 12 synthetic customer identities and 24 provider bookings across requested, confirmed, in-progress, completed, cancelled, declined and no-show states. Each synthetic customer is linked to two test product orders and two service bookings. The platform customer directory reports order count, paid/refunded order count, paid lifetime value and booking count using independent aggregates. The customer directory API is platform-super-admin-only. The booking API is provider-store-scoped; provider store administrators can advance permitted booking lifecycle states, while platform administrators have read-only oversight. Both APIs include test rows only when the Beta fixture visibility gate is enabled. Test bookings do not send notifications, collect payments, reserve capacity or represent real service delivery.

The migration and extended fixture are committed to `codex/simatu-work` and have been applied to the connected shared Supabase project. Read-only verification confirmed 12 synthetic customer rows and 24 synthetic bookings, zero live bookings/customer accounts, RLS enabled and no anon/authenticated SELECT privileges. Application APIs expose these rows only behind the Beta fixture gate; do not deploy the branch to Vercel Production or merge it into `main`. Public booking creation, availability collision/capacity enforcement, customer notifications and service payment/refund flows remain unimplemented and must be treated as separate work.

