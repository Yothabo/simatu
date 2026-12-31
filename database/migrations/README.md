# Database foundation

The active database foundation supports the Moodboard taxonomy and media, the platform Super Admin security boundary, and the authenticated client calendar/reminder capability.

Retained schema objects:

- `public.moodboard_categories`
- `public.moodboard_subcategories`
- `public.moodboard_content_media`
- `public.admins`
- `public.admin_sessions`
- `public.admin_activity_log`
- `public.client_calendar_entries`
- `public.client_calendar_reminder_deliveries`
- `public.client_notifications`

The retained SQL files define the Moodboard, platform administrator and client calendar foundations. Migration `20261231_011_client_calendar_and_reminders.sql` adds client-owned personal plans, provider-booking calendar references and idempotent reminder delivery records. It is separate from the retired provider booking workflow; no authoritative provider booking table or API currently exists. The future booking service must call the calendar sync adapter after its own booking transaction commits.

Migration `20261231_010_retire_deferred_provider_and_retail_schema.sql` is the forward-only retirement boundary for provider workflow and legacy retail relations from older environments. It uses `DROP TABLE IF EXISTS` without `CASCADE`, preserves the retained Moodboard, Super Admin and client calendar relations, and never deletes Supabase Auth users. The read-only catalog audit on 2026-12-31 found only the six Moodboard and Super Admin public relations; the retirement statements are therefore no-ops in that audited database.

Moodboard media is stored separately in the `moodboard-media` bucket. Browser clients may read published taxonomy; writes and media metadata management remain behind the authenticated Super Admin API.


## Product scope boundary

The retained database foundation documented above is a Moodboard and platform-administration foundation. It is not evidence of a complete service-provider, booking or commission-wallet schema. The current product target is service-provider-only; see `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`. Do not add or restore product retail, storefront, inventory, goods checkout or store-order tables. Do not infer that provider commission/wallet is approved: its policy remains an approval draft. Database changes require their own approved task and migration verification. Migration 009 has not been executed against the hosted database. Migration 011 is authored but must be applied only after separate owner approval and confirmation of the non-production target.
