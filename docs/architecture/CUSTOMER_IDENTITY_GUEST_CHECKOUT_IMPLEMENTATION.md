# Customer Identity and Guest Transaction Implementation

## Implemented foundation
- One platform-wide customer account linked to Supabase Auth; no store-specific customer identity.
- Optional display and preferred names are stored separately from authentication credentials.
- Customer OTP uses an isolated Supabase client storage key and cannot replace the administrator session.
- Marketplace checkout remains available without an account.
- After checkout, a customer can request an SMS code and activate a profile without a password or long registration form.
- The server validates the Supabase access token and requires a confirmed phone number.
- A guest marketplace order is claimed only when its order reference and stored phone match the authenticated, phone-verified customer.
- Each claim is audited; an order can be claimed once and cannot be reassigned.
- Original order name, phone and delivery-address snapshots remain unchanged.
- Consent is modelled separately. Account activation does not grant marketing consent.
- Provider service bookings are not modified by this marketplace identity slice.

## Security boundaries
- Customer IDs are derived from the authenticated Supabase user on the server.
- Contact-number equality without verified Supabase phone authentication is insufficient.
- Customer tables have RLS enabled and direct anon/authenticated table access revoked.
- Guest order creation remains available without a customer session.

## Not included yet
- Customer order-history UI, saved addresses or payment methods.
- Email-based activation and recovery.
- Provider service booking identity and claim flows.
- Consent management UI and marketing subscriptions.
- Support, account deletion and data export workflows.

## Production dependency
The SMS OTP flow depends on Supabase Auth phone sign-in and a configured SMS provider. Configure and test the provider, rate limits, abuse controls and South African number delivery before enabling this in production. Only a server-validated Supabase session can create or link the customer identity.
