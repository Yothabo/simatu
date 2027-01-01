# Client workspace

The client workspace is the service-seeker experience.

## Responsibilities

- Guest-first service discovery through the Moodboard.
- Service taxonomy browsing and contextual search.
- Aggregate market summary followed by identified provider results.
- Client-controlled provider selection and enquiry submission.
- Provider Chats presentation (currently local preview-only), future offer review and client-authorised counteroffers.
- Booking, calendar, reminders, saved services, activity and account settings.
- Client safety, privacy and support experiences.

## Current implementation locations

The public entrypoint in `index.ts` composes client-owned pages from `pages/`. The Moodboard and dock remain reusable discovery-system modules under `src/systems/homepage/discover` while their client-facing orchestration is migrated.

## Boundary

Client UI may consume public provider data and client-authorised API contracts. It must not own provider profile-management rules, provider availability mutation, admin verification or platform publication controls.
