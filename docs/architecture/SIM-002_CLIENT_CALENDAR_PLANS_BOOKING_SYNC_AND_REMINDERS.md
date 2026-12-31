# SIM-002 — Client Calendar Plans, Booking Synchronisation and Reminders

## Objective

Replace the hardcoded calendar preview in the existing client dock with a persistent, authenticated calendar. Preserve the established dock layout, charcoal styling and spacing. The calendar must distinguish client-created plans from provider bookings and must never imply that a personal plan is a provider-confirmed appointment.

## Inspected baseline

- `ServiceRequestComposer.tsx` currently renders six fabricated `PREVIEW_BOOKINGS`; there is no calendar persistence or appointment editor.
- The current runtime has only Moodboard and Super Admin APIs. The provider/booking schema was explicitly retired by migration `20261231_010`.
- `requireAuthenticatedUser` validates a Supabase bearer token. The browser Supabase client is available at `src/utils/supabase.ts`.
- `api/core.mjs`, `vercel.json` and `scripts/check-architecture.js` enforce an exact API route and handler allowlist.
- Existing Resend configuration names are `RESEND_API_KEY` and `RESEND_FROM_EMAIL`; no reusable server-side delivery service currently exists.
- The product lifecycle requires authoritative booking state, auditability, idempotency and notifications only after successful commits.

## Scope and implementation batches

### Batch 1 — Calendar data foundation
- Add a forward-only migration for client-owned calendar entries and reminder-delivery records.
- Support personal plans separately from provider-booking references.
- Store absolute appointment timestamps plus the user's IANA timezone; validate date/time in the API.
- Add ownership indexes, due-reminder indexes, uniqueness/idempotency constraints and restrictive RLS. Access remains through the authenticated server API.
- Do not recreate the retired provider schema or introduce retail/store/product tables.

### Batch 2 — Authenticated calendar API
- Add a Vercel API entrypoint and server handler for listing a user's entries and creating, updating and deleting personal plans.
- Provide an inline email magic-link sign-in/sign-up entry point for clients, using a dedicated Supabase client storage key so client sessions cannot overwrite the Super Admin session. The redirect origin must be allowlisted in Supabase Auth URL configuration.
- Resolve identity only from validated Supabase Auth; never trust a body-supplied user ID.
- Reject creating or moving personal plans into the past. Keep completed/history records immutable where appropriate.
- Add an internal booking-sync helper contract that upserts a calendar reference idempotently when the future authoritative booking service commits a booking. A personal plan must never be promoted to a confirmed booking by client input.
- Add route and handler entries to the exact architecture allowlist.

### Batch 3 — Reminder pipeline
- Persist reminder preferences and delivery attempts.
- Add a scheduled Vercel handler secured with `CRON_SECRET`; claim due reminders transactionally, deduplicate deliveries and record provider outcomes.
- Send minimal transactional email through Resend using `RESEND_API_KEY` and `RESEND_FROM_EMAIL`; never include secrets or unnecessary personal details.
- Add in-app reminder state. A browser notification may be used as an enhancement when permission is granted, but must not be the only delivery mechanism.
- Use Vercel Schedules at a 15-minute cadence as the baseline compatible with Hobby. Schedules have a 1–15 minute jitter window, and Hobby supports a run every 15 minutes. Reminder copy and UI must not promise exact delivery time.

### Batch 4 — Existing dock calendar UI
- Remove all hardcoded sample appointments.
- Load the authenticated user's calendar records from the API.
- Future dates are selectable for personal plans; provide a simple date/time/title/notes/reminder editor and edit/delete actions.
- Past dates with no recorded entries are visibly muted and disabled.
- Past dates with records remain selectable and show what happened, with the original record status and timestamps.
- Provider-booking records display provider, service, appointment time, booking date and authoritative status when a booking source is available.
- Preserve the current dock, typography, palette, calendar centering and 24px/8px grouping system. Do not redesign unrelated panels.

### Batch 5 — Verification
- Add targeted tests for authorization, ownership isolation, date validation, past-date state, duplicate reminder claims, retries and booking-sync idempotency.
- Include the calendar API, reminder worker and booking-sync `.mjs` test files explicitly in Vitest's include list so CI does not silently skip them.\n- Run targeted tests, TypeScript, architecture checks and production build where the available environment permits.
- Review the final diff and task register. Do not deploy or apply hosted migrations.

## Important integration boundary

There is currently no provider booking API or active booking table in the runtime. This task must not fabricate one or recreate the retired provider schema. It will implement the calendar's booking-reference contract and idempotent sync helper so the future booking service can write its authoritative records into the calendar. End-to-end automatic booking population remains unverified until that booking service exists and calls the helper.

## Operational prerequisites and limits

- The migration is authored only; applying it to the shared Supabase database requires separate explicit approval and confirmation of the target.
- Client magic-link authentication requires the deployed application origin to be present in Supabase Auth's allowed redirect URLs.
- Scheduled email delivery requires `SUPABASE_DB_RUNTIME_URL`, `CRON_SECRET`, `RESEND_API_KEY` and `RESEND_FROM_EMAIL` to be configured in the permitted runtime environment. This task must not change hosted secrets.
- Vercel Schedules are preferred over legacy Cron Jobs for new scheduled work. Schedules have a 1–15 minute jitter window; Hobby supports a run every 15 minutes. Delivery can be late, so no exact-minute promise is made. No deployment is part of this task.
- No work on `main` or `beta`; no deployment, production cutover, hosted DB mutation, DNS change or secret update.

## Acceptance criteria

- No fabricated appointments appear.
- Clients can establish a persistent account from the calendar using email magic-link authentication without replacing the Super Admin session.
- Personal plans are authenticated, persistent, editable and distinct from bookings.
- Past empty dates are disabled and muted; past dates with history show the recorded events.
- Reminder preferences and delivery attempts persist; duplicate scheduling/retries cannot send duplicate reminders.
- Provider booking sync is idempotent and preserves authoritative status, with the current absence of a booking source clearly recorded as an integration limitation.
- Existing dock design and spacing remain intact.
- Targeted tests and build checks pass; final diff is reviewed.
