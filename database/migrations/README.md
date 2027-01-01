# Database foundation

The active database foundation supports the Moodboard taxonomy and media, the platform Super Admin security boundary, the authenticated client calendar/reminder capability, and the new service-provider catalogue/guest discovery schema authored in migration 012.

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

Migration `20261231_010_retire_deferred_provider_and_retail_schema.sql` is the forward-only retirement boundary for legacy provider workflow and retail relations from older environments. Migration `20270101_012_provider_catalogue_and_guest_discovery.sql` introduces a new normalized provider catalogue using new relation names; it does not recreate the retired `provider_services`, `provider_service_coverage` or `service_provider_profiles` tables. It uses `DROP TABLE IF EXISTS` without `CASCADE`, preserves the retained Moodboard, Super Admin and client calendar relations, and never deletes Supabase Auth users. The read-only catalog audit on 2026-12-31 found only the six Moodboard and Super Admin public relations; the retirement statements are therefore no-ops in that audited database.

Moodboard media is stored separately in the `moodboard-media` bucket. Browser clients may read published taxonomy; writes and media metadata management remain behind the authenticated Super Admin API.


## Product scope boundary

Migration 012 adds provider profiles, service offerings, pricing, appointment modes, approximate public service locations, coverage, travel-fee rules, published availability indicators, portfolio media and hashed guest-discovery rate limits. Provider records are denied direct browser access by RLS and are exposed only through participant-aware APIs. Public location fields contain approximate coordinates and area labels only; exact residential/client addresses are not part of this migration. Guest market summary does not return provider identities; provider identity fields are returned only from the second-stage provider-results endpoint. The endpoint uses a short-lived signed discovery token and a transparent alphabetical, unranked list while the owner-approved exposure/ranking algorithm remains outstanding. Migration 012 is authored but has not been applied to any hosted database. The current product target is service-provider-only; see `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`. Do not add or restore product retail, storefront, inventory, goods checkout or store-order tables. Do not infer that provider commission/wallet is approved: its policy remains an approval draft. Database changes require their own approved task and migration verification. Migration 009 has not been executed against the hosted database. Migrations 011 and 012 are authored but must be applied only after separate owner approval and confirmation of the non-production target.
