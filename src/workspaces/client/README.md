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

## Discovery integration

The client workspace exposes a typed two-stage discovery API in `discovery/api/`: an aggregate-only market summary starts a short-lived discovery session, then provider identities and service cards are fetched separately with its signed token. Both requests use POST bodies, disable caching and preserve server error statuses. This API client is covered by unit tests; it is not yet connected to a client-facing results screen. The provider catalogue migration must be applied and verified before the live database flow can be enabled.

## Boundary

Client UI may consume public provider data and client-authorised API contracts. It must not own provider profile-management rules, provider availability mutation, admin verification or platform publication controls.
