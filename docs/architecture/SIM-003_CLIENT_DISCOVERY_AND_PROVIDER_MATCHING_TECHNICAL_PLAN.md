# SIM-003 — Client Discovery and Provider Matching Technical Plan

**Status:** Owner-approved — implementation in progress  
**Branch:** `codex/simatu-work`  
**Task:** `SIM-003`  
**Authority:** Product behaviour is defined by `docs/product/CLIENT_DISCOVERY_TRUST_PRIVACY_AND_NEGOTIATION_MODEL.md` and `docs/product/SERVICE_BOOKING_LIFECYCLE.md`. This document translates those decisions into a source- and schema-aware implementation sequence; it does not claim that the future provider workflow exists.

## 1. Required client journey

1. The client selects a Moodboard service tile. The tile's category ID, subcategory ID, display title and source are passed as structured discovery context.
2. Smart Chat opens directly into a new discovery thread. The tile title is context, not a fabricated client-authored message.
3. The server immediately searches eligible providers using the selected service and an initial 20 km discovery radius, plus the client's approximate location when available.
4. Smart Chat's first response is a factual, aggregated market snapshot. It reports the number of eligible specialists, coverage area, service-price range, known travel-fee range, service modes and useful availability indicators. It does not expose provider names, profile images, handles, direct contact details or provider IDs in this first response.
5. The client can then open the matching-provider list. Provider cards may identify providers and show comparable service capabilities, pricing, appointment modes, travel fees, location/distance, availability indicators and eligible review context. The market summary and provider list are separate disclosure stages.
6. The client selects one provider or a chosen group to approach. No request is broadcast to providers the client did not select.
7. Before invitations are sent, the backend rechecks provider status, service eligibility, coverage and current availability. An availability indication is not a booking confirmation.
8. Only after the client explicitly submits an enquiry are selected providers notified. Guests may discover and compare, but must create an account and verify control of their email before provider-facing requests or conversations begin. Registration must not silently submit a prepared request.
9. Provider-authored responses/offers enter the existing agreed negotiation model. Client-side AI may explain offers and prepare a client-authorised response, but neither assistant negotiates autonomously with the other. The client retains control of counteroffers and acceptance.
10. Booking confirmation follows the authoritative service lifecycle and its server-side conditions. A search result, invitation, provider response or availability check is never presented as a confirmed booking.

No budget question is required before discovery. Show the actual market price distribution first. Do not invent missing prices or travel charges; label unavailable or quote-required data explicitly. Present service fees and travel charges separately, and show a combined estimate only where the data supports it.

## 2. Source inspection findings

### Moodboard and Smart Chat

- `src/systems/homepage/discover/KineticMoodboard.tsx` is now a compatibility export. The implementation lives at `src/systems/homepage/discover/moodboard/KineticMoodboard.tsx`; nested service-board tile clicks remain intentionally inert until Batch B. Moodboard navigation, persistence, gestures, canvas and tile rendering are separated into hooks/components.
- The parent Moodboard renders `ServiceRequestComposer` with only the selected category and subcategory display strings. It does not pass the selected taxonomy IDs as structured Smart Chat context.
- `src/systems/homepage/discover/ServiceRequestComposer.tsx` is now a compatibility export. The dock composition lives at `src/systems/homepage/discover/dock/Dock.tsx`, with Smart Chat at `dock/panels/smart-chat/SmartChatPanel.tsx` and session-local conversation state in `dock/composer/useSmartChatConversations.ts`. It still has no provider-search request, no structured discovery context and no persistent assistant conversation API.
- The current Smart Chat thread explicitly renders: “I can keep your messages visible in this session, but I can't analyse your request or look for service providers just yet.” The composer therefore is a UI shell, not an operating discovery agent.
- `src/systems/homepage/discover/ConversationPanel.tsx` is now a compatibility export for `dock/panels/provider-chats/ProviderChatsPanel.tsx`. It remains a local demonstration using hardcoded provider conversations; it is not the provider negotiation system and must not be reused as a source of real provider data.
- `src/domain/services/service-discovery-search.ts` contains deterministic local taxonomy suggestions. It does not query provider records; provider matching is handled by the separate server discovery read model.

### API and database

- Current `vercel.json` exposes guest discovery summary and identified provider-results POST routes in addition to Moodboard, Super Admin, activity and client calendar/reminders. Provider account self-service, enquiries, offers, provider conversations and authoritative booking routes are not implemented.
- `server/functions/discovery-summary.mjs` and `server/functions/discovery-providers.mjs` implement the two-stage guest discovery read model. They use the normalized provider catalogue migration as their schema contract. No provider self-service, enquiry, offer, negotiation or booking handler exists yet.
- `database/migrations/20270101_012_provider_catalogue_and_guest_discovery.sql` defines the proposed provider profile, service offering, pricing, modes, locations, coverage, availability and guest rate-limit schema. It is authored but has not been applied to a hosted database. No authoritative provider booking, enquiry, offer or conversation schema currently exists.
- `20261231_010_retire_deferred_provider_and_retail_schema.sql` is the deliberate retirement boundary for old provider and retail relations. Do not reverse that migration or restore the retired schema by copying old tables back.
- `20261231_011_client_calendar_and_reminders.sql` creates client-owned calendar records and provider-booking references only. It is not a provider booking system.
- `server/functions/calendar.mjs` demonstrates the current backend conventions: PostgreSQL via the shared runtime pool, authenticated-user enforcement, parameterised SQL, private/no-store responses and transactional writes.

## 3. Architectural boundaries

### 3.0 Participant workspaces

The frontend is organised around three distinct participants:

- `src/workspaces/client` owns service discovery, provider comparison, client communications, enquiries, booking and client account experiences. Its current pages are composed from the existing `src/systems/homepage` implementation.
- `src/workspaces/provider` owns provider identity/onboarding, service catalogue, prices, coverage, availability, incoming enquiries, provider-authored offers, conversations, portfolio and provider booking operations. The workspace boundary is documented, but provider self-service UI and routes are not yet implemented.
- `src/workspaces/admin` owns platform governance, taxonomy, provider verification/publication, safety, moderation and audit operations. Its public entrypoint currently composes the existing Super Admin page and feature modules.

The app shell imports executable pages through workspace entrypoints. Workspace internals must not import another participant workspace. Cross-participant collaboration uses service-domain contracts and server-authorised APIs. The provider workspace is deliberately not exposed as a route until its authenticated UI and server-side access controls are implemented.

Canonical taxonomy and deterministic service discovery rules live in `src/domain/services`, independent of the client Moodboard and admin UI. The old `src/domain/marketplace` path is a compatibility facade only.

### 3.1 Discovery read model

Discovery is read-only and guest-accessible. The server must resolve the taxonomy identity, validate location/radius input, apply provider eligibility and coverage rules, and query authoritative provider/service records. The browser must never calculate provider counts, price ranges or availability from a partial client-side provider list.

Use a two-stage response contract:

- **Market summary:** aggregate counts and ranges only; no provider identity or stable provider-specific identifiers.
- **Provider results:** identified provider cards, returned only when the client explicitly opens the results list after seeing the summary.

The default radius is 20 km. It is a starting search preference, not a universal hard exclusion. Eligible providers outside the preferred radius may be included in a clearly separated extended-coverage group when their declared coverage and willingness to travel make the service practical. Show distance and known travel charges; do not infer travel cost from distance.

The aggregate summary should include:
- total eligible specialists;
- service-price min/max and, where meaningful, median or grouped price bands;
- count by supported appointment mode (provider premises, client location/home visit, or other declared mode);
- travel-fee min/max by mode where provider data exists;
- availability summary based on current provider schedules, clearly labelled as an indicator;
- explicit counts of providers with quote-required or missing price information.

Suppress provider-level identity and avoid leaking individual pricing records through the aggregate contract. Use bounded result counts, query timeouts, rate limits and private/no-store caching semantics where location is present.

### 3.2 Provider catalogue and coverage records

The current database has no verified, applied provider catalogue. Migration `20270101_012_provider_catalogue_and_guest_discovery.sql` has been authored as a new service-only forward migration and remains unapplied. It defines provider profiles, service offerings, pricing, modes, locations, coverage, availability and rate limits. The discovery handlers are authored against that contract but cannot return live provider records until the migration is applied and the catalogue is populated through the approved process. Do not revive store/product tables or assume migration 010 can be undone.

The schema design must cover these authoritative concepts (final names and normalisation are to be fixed in the approved migration plan):

- provider account/profile and public identity, with explicit active/eligible status;
- provider service capabilities linked to canonical category/subcategory IDs;
- service-specific pricing models (fixed, starting-from, bounded range, quotation required), currency, duration and applicable conditions;
- service delivery modes (provider premises, client location/home visit, remote/other where the service permits);
- provider service locations, service coverage and willingness to travel;
- travel-fee rules, kept distinct from the service price;
- availability rules, exceptions, capacity and appointment modes;
- provider portfolio/service media and public display controls;
- service requests, selected-provider invitations, provider responses/offers, client counteroffers and authoritative booking references;
- participant-scoped conversation/message records or a documented integration with the eventual communications store;
- append-only lifecycle/audit events and idempotency keys for material transitions;
- completed-engagement-linked client/provider review records and calculated reputation projections, with moderation state kept separate from raw review provenance.

Keep account identity, public display identity, approximate discovery location and exact service address as separate data concepts. Store exact addresses only when required for a submitted service request; do not include them in discovery queries, aggregate responses, public provider results or broad notifications. Exact client addresses are disclosed only to selected providers when required for the agreed service and authorised by the client. Provider residential addresses receive equivalent protection.

### 3.3 Matching and fair opportunity

Separate hard eligibility from preferences:

- Hard eligibility: provider is active and request-eligible; offers the selected service capability; supports the requested mode; covers the location or has declared willingness and practical ability to travel; satisfies material safety/legal/capacity constraints.
- Ranking/preferences: service fit, distance, availability, experience, indicative price, verified review context and client preferences.

Do not rank solely by cheapest price or distance. New providers must not be treated as poor performers solely because review history is limited. Where eligible results are numerous, apply deterministic, auditable exposure/rotation so the same providers are not permanently favoured. Explain extended-radius results and uncertain travel fees.

### 3.4 Smart Chat orchestration

Tile selection should call the existing Smart Chat launch path with a typed context object containing at least category ID, subcategory ID, labels, tile/source identifier and an idempotent discovery-session/request key. Do not encode the service context only in free text.

The first assistant message must be produced from the completed server search result, not from an LLM guess. A deterministic formatter should state the actual count and grounded market ranges. The AI may then help interpret the results, explain differences or collect genuinely missing information, but it must not add greetings, filler questions or invented facts.

No existing AI execution endpoint is present in the inspected current runtime. The implementation plan must choose and configure the approved provider-neutral AI adapter/orchestrator only after inspecting current AI dependencies, secrets configuration and the established Intelligence architecture. Core provider matching, counts, price aggregation and eligibility must remain deterministic server-side and must not depend on model output.

## 4. API sequence and authority

The implementation should expose explicit, versioned service-domain endpoints behind the existing Vercel request adapter and shared server conventions. Proposed operations:

1. Guest discovery summary: input taxonomy IDs, approximate coordinates or an area selection, preferred radius and optional service mode. Output aggregate-only market snapshot and a discovery token.
2. Provider results: input the discovery token and approved filters. Output paginated, identified provider cards and only public fields.
3. Prepare enquiry: authenticated client creates/updates a private draft request; no provider is notified.
4. Submit invitations: authenticated client explicitly chooses provider IDs; backend revalidates eligibility/availability, records one invitation per selected provider and emits idempotent notifications.
5. Provider response/offer: provider-authenticated action records availability, questions, quotation, scope, timing and conditions.
6. Client counteroffer/decision: authenticated client action validates explicit budget/scope authority; acceptance is a separate transition.
7. Booking lifecycle: authoritative transaction validates current offer and required confirmation conditions; only then syncs a provider booking to the client's calendar.

All writes must enforce participant/role authorisation server-side, validate current state, be idempotent where retried, use transactions for multi-record state changes and append audit events. Notifications are emitted only after transaction commit. No client service payment collection is introduced; clients pay providers directly under the product boundary.

## 5. Guest, location and identity rules

- Guest users may browse taxonomy, run discovery, see aggregate market summaries and compare public provider results.
- Email-control verification and a minimal account are required before a provider invitation is delivered or a provider conversation begins.
- A prepared guest request must not be silently submitted after registration; show it again and require explicit submission.
- Use approximate coordinates or a client-selected area for discovery. If location permission is unavailable, ask for an area only when needed; do not invent a current location.
- Exact address is collected progressively only for a service mode that requires it and only when the client is ready to submit the request.
- Email verification proves control of an email address, not legal identity. Do not infer a verified name from the email username.
- Apply rate limits, bot controls, account-enumeration resistance, secure session handling and participant-scoped data access.

## 6. Negotiation and booking state invariants

- Provider invitations are client-selected and are not obligations for providers to accept.
- Provider availability/interest, provider quotation, client counteroffer, accepted offer and confirmed booking are distinct states.
- Provider-authored prices, scope, dates and conditions remain provider-controlled.
- Client-side assistance may draft or send only actions within explicit client authority. It may not increase the authorised maximum, alter material scope, accept an offer or bind the client without the required human approval.
- Provider and client assistants never negotiate autonomously with each other.
- A confirmed booking requires the authoritative booking lifecycle conditions; no discovery result or availability response is shown as confirmed.
- Calendar synchronisation occurs only after the booking transaction commits.

## 7. Reviews and reputation

Reviews are permitted only for genuine completed engagements. Client and provider reviews are independent; a rating requires written feedback. Preserve raw submitted content and provenance; keep publication, reporting, moderation and appeal states auditable. Calculate average ratings from eligible review records and always display the review count. Do not fabricate ratings or penalise new providers for having no reviews. Final review-window, moderation and appeal parameters remain owner decisions and must be resolved before that phase is implemented.

## 8. Implementation batches and acceptance checks

### Batch A — authoritative provider data and guest discovery
- Add the new service-only provider/catalogue/coverage/price/availability schema through a forward-only migration.
- Implement guest aggregate summary and provider-result APIs.
- Test empty catalogue, missing prices, mixed delivery modes, travel-fee uncertainty, radius/extended coverage, inactive providers, out-of-coverage providers, duplicate service capability and privacy-safe aggregate output.
- Verify no provider identity or exact address leaks from the summary endpoint.

**Implementation checkpoint — 2027-01-01**
- Migration `20270101_012_provider_catalogue_and_guest_discovery.sql` is authored but not applied. It creates normalized provider profiles, service offerings, pricing, modes, approximate public locations, coverage, travel fees, weekly availability, exceptions, portfolio media and hashed discovery rate limits. New relation names deliberately avoid restoring legacy `provider_services`, `provider_service_coverage` and `service_provider_profiles`.
- `POST /api/discovery/summary` validates taxonomy and optional approximate coordinates from the request body, coarsens coordinates to two decimal places, enforces a hashed-IP rate limit, and returns aggregate provider/service counts, appointment-mode counts, price/travel-fee ranges and a clearly qualified published-schedule indicator. It does not return provider identities or put location coordinates in the URL.
- `POST /api/discovery/providers` requires a signed ten-minute discovery token in the request body and returns public provider cards only after the second-stage request; the token is not placed in the URL. The interim order is explicitly alphabetical and unranked; it is not represented as a recommendation score or fair-exposure algorithm.
- The API layer stores no raw client IP and exposes no phone, email or exact address. Public location values are approximate coordinates rounded to two decimal places and area labels only; provider coordinates are stored at the same coarse precision.
- The homepage structural refactor is verified; Moodboard-to-Smart-Chat activation and summary-first rendering remain Batch B.
- Migration application and any hosted configuration remain separately gated by explicit owner approval.

### Batch B — Moodboard and Smart Chat integration
- Make subcategory service tiles actionable in `discover/moodboard/KineticMoodboard.tsx` without changing Moodboard layout or visual styling.
- Pass structured taxonomy context from Moodboard into `discover/dock/Dock.tsx` and open Smart Chat immediately.
- Execute discovery on the server and render the aggregate market snapshot as the first assistant message.
- Add explicit transition from market summary to identified provider results.
- Preserve context through thread navigation and retries; do not create duplicate conversations/searches from repeated clicks.
- Test all tile categories, keyboard activation, drag-vs-click behaviour, failed search, zero results and location permission denial.

### Batch C — client selection, invitations and negotiation
- Let the client select one or multiple identified providers.
- Require verified account and explicit submission before any provider is notified.
- Recheck availability and eligibility server-side; record invitations and provider responses.
- Connect the selected-provider conversation to the provider communication system, not the current hardcoded `ConversationPanel` demonstration.
- Enforce bounded client-side negotiation assistance and human approval for binding decisions.

### Batch D — booking, calendar, reviews and trust
- Implement authoritative booking transitions, audit and calendar sync.
- Implement completed-engagement-linked two-sided reviews and calculated reputation.
- Add moderation, reporting, appeal, retention/deletion and abuse protections.
- Verify lifecycle concurrency, idempotency, access control and notification ordering.

### Required verification
- Unit tests for matching eligibility/ranking/fairness and deterministic summary aggregation.
- API contract tests for guest read-only access, authenticated writes, provider isolation and exact-address disclosure.
- Database migration static review and schema tests against an authorised non-production database only after separate migration approval.
- UI tests for tile launch, structured context, immediate chat opening, summary-first flow, provider list disclosure and selected-provider invitation.
- TypeScript, architecture guard, unit tests and production build.
- No hosted database mutation, beta merge, Vercel deployment or production release is included in this task without separate explicit authorisation.

## 9. Open decisions before the relevant implementation batch

The following are deliberately not guessed:
- Matching exposure/rotation algorithm and provider invitation caps/expiry.
- Availability freshness window and whether the initial result displays exact slots or a coarse indicator.
- Review window, moderation and appeal parameters.
- Exact client-authorised negotiation actions and approval thresholds.
- Authentication/recovery details, display-name policy and risk-based additional verification.
- Exact-address encryption, access logging, retention and deletion controls, subject to South African privacy/legal review.
- AI provider/model and request-scoped orchestration configuration; deterministic discovery must work independently of AI availability.

## 10. Approval boundary

The owner explicitly approved this technical plan and authorised implementation on 2027-01-01. SIM-003 is in IMPLEMENT on `codex/simatu-work`. The homepage structural refactor tranche is complete and verified; Batch A (authoritative provider data and guest discovery) is underway: schema and API code are authored, with verification pending. Repository migrations and API code may be prepared and tested, but applying migrations to any hosted database, merging to `beta`, touching `main`, deploying or releasing requires separate explicit authorisation.
