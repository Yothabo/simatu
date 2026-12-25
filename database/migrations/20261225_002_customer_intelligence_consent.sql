BEGIN;

ALTER TABLE public.customer_consent_events
  DROP CONSTRAINT IF EXISTS customer_consent_events_purpose_check,
  DROP CONSTRAINT IF EXISTS customer_consent_events_channel_check;

ALTER TABLE public.customer_consent_events
  ADD CONSTRAINT customer_consent_events_purpose_check
    CHECK (purpose IN (
      'platform_marketing',
      'store_marketing',
      'service_updates',
      'ai_personalisation',
      'ai_persistent_memory'
    )),
  ADD CONSTRAINT customer_consent_events_channel_check
    CHECK (channel IN ('email', 'sms', 'whatsapp', 'push', 'in_app'));

COMMENT ON COLUMN public.customer_consent_events.purpose IS
  'Purpose-specific consent. AI personalisation and persistent memory are independent from marketing and service-update purposes.';
COMMENT ON COLUMN public.customer_consent_events.channel IS
  'Communication channel for messaging purposes, or in_app for account-controlled AI consent decisions.';

COMMIT;
