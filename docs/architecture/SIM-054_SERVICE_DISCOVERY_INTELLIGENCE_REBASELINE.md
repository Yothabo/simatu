# SIM-054 — Service Discovery Intelligence Rebaseline

**Task:** SIM-054  
**Branch:** `codex/simatu-work`  
**Status:** Implementation — service-only event contract and deterministic matcher implemented; migration is source-only and not applied  
**Product boundary:** Service-provider-only marketplace; Moodboard taxonomy remains local-first.

## 1. Decision and scope

Retire the former product-shopping Companion and product-commerce Intelligence assumptions. Retain only reusable, inactive foundations that can support service discovery under a later, explicitly approved service workflow.

The marketplace remains the authority for canonical service identity, publication, public provider facts and any future availability facts. Intelligence must not become a second catalogue or booking authority.

This task does not design or implement client/provider communications, booking, reservation, deposits, cancellation, refunds, dispute handling or payment flows. Those are intentionally deferred to a separate owner-led product and workflow design. Negotiation remains disabled until that design establishes the client/provider interaction and consent rules.

Live model inference, model-provider credentials, persistent memory, customer profiling, embeddings, learned ranking and proactive messaging remain disabled and out of scope.

## 2. Inspected baseline

- `intelligence/contracts/events.mjs` currently accepts product views, cart changes, checkout events, product inventory and order lifecycle events alongside category and service views.
- `intelligence/database/001_event_ingestion.sql` repeats the product/cart/checkout/order event allowlist. The Intelligence database is documented as a separate project and this SQL foundation has not been applied.
- `intelligence/server/ingest.mjs` is a signed, bounded, insert-only ingestion boundary. It does not invoke a model. No current API-tree route wires it into the marketplace.
- `intelligence/runtime/database.mjs` requires a dedicated `INTELLIGENCE_DATABASE_URL`; it does not fall back to the marketplace database.
- `docs/architecture/SIMATU_INTELLIGENCE_NETWORK_IMPLEMENTATION.md` still describes product/order/inventory facts and a Shopping Companion.
- `database/migrations/20261129_001_marketplace_discovery_intelligence.sql` defines product/store/revenue/purchase-weighted discovery analytics. It is not a service-only ranking foundation.
- `database/migrations/20261225_001_marketplace_intelligence_outbox.sql` emits product-order and product-inventory events. SIM-066's retirement migration removed its private outbox table; no active publisher route remains.
- `database/migrations/20261225_002_customer_intelligence_consent.sql` refers to a customer-consent table that was retired by SIM-066. AI personalisation and persistent-memory purposes must not be represented as active capabilities.
- The current Moodboard uses the bundled canonical service taxonomy and treats remote metadata as optional. The current API tree has no live provider-search endpoint after SIM-066.
- `docs/architecture/SIM-050_SERVICE_DISCOVERY_IMPLEMENTATION.md` documents useful privacy constraints, but its discovery endpoint and provider-service assumptions must be revalidated against the reduced foundation before they are reused.

## 3. Target service-only event contract

Retain a small, versioned, allowlisted event envelope for service discovery only:

- `discovery.category_viewed`
- `discovery.subcategory_viewed`
- `service.viewed`
- `service.search_submitted`

Payloads may contain canonical category/subcategory slugs and opaque service IDs, plus a bounded, non-sensitive search intent token only if the user-facing search design explicitly permits it. Do not collect raw search text by default. Do not add customer IDs, stable profile keys, contact details, exact addresses, precise coordinates, private budgets, provider floors, message bodies or booking/transaction details.

Session linkage remains off by default. Any future subject-linked analytics or personalisation requires purpose-specific consent, withdrawal and retention/deletion design before activation.

The existing HMAC, request-size, source allowlist, schema-version and idempotency protections can be reused. Ingestion remains disabled until a separate Intelligence project and preview-only configuration are explicitly approved.

## 4. Deterministic discovery contract

Where a canonical published service projection exists, matching must be deterministic and auditable:

1. Accept only server-projected, published service records and explicitly public provider fields.
2. Apply exact category/subcategory constraints first.
3. Apply bounded normalized text matching against public service title, description and approved public terms.
4. Exclude unpublished, suspended, disabled or non-discoverable services.
5. Use only authoritative, explicitly supplied availability facts. Never infer a slot, distance, rating or capacity.
6. Use transparent, fixed ordering rules and stable tie-breakers. Do not use hidden provider-quality scores, inferred willingness to pay, personal profiles, fake scarcity or ad placement.
7. Return only the public service/provider projection; never pass private provider floors, client ceilings, exact addresses or contact details to the matcher.

No live search API should be introduced until the canonical provider/service/availability projection has been re-established after SIM-066 and the client discovery workflow is designed. A pure deterministic matcher may be implemented against an explicit allowlisted projection, with tests proving that private fields are ignored.

## 5. Negotiation boundary

Negotiation is not enabled by this task. The previous per-service negotiation flag must not be treated as permission to expose a negotiation interface or begin a negotiation.

A later owner-approved workflow must define provider opt-in, private floor and client ceiling handling, bounded rounds, explicit bilateral acceptance, human override, agreed terms, expiry and dispute evidence. Private floor and ceiling values must never be returned to the other party or public discovery. No negotiation UI, messages, booking or reservation side effects are included here.

## 6. Implementation sequence after approval

1. Replace the Intelligence event allowlist and tests with service-discovery-only events; keep model inference and persistent memory absent.
2. Align the independent Intelligence SQL schema with the service-only event contract through a forward migration. Preserve ingestion security, idempotency and data isolation. Do not connect or apply it to a hosted project in this task.
3. Retire stale product-shopping documentation and mark the historical product/store discovery and commerce outbox migrations as retired by the SIM-066 schema reset; do not rewrite already-applied migration history.
4. Add a pure deterministic service matcher over a strict public projection, with stable scoring/tie-breaks and tests for publication, taxonomy, availability, privacy, fairness and no commerce side effects.
5. Keep the event publisher, model inference, persistent memory and all customer profiling disabled. Do not create a new public search route until the canonical service projection and user-facing discovery workflow are approved.
6. Update architecture documentation and add regression checks that reject product/cart/checkout/order/inventory Intelligence events and any private-field leakage.

## 7. Verification

- Unit tests accept only the service discovery event allowlist and reject product/cart/checkout/order/inventory event types.
- HMAC signature, clock-skew, source allowlist, request-size, malformed payload and idempotency tests remain passing.
- Deterministic matching tests cover exact taxonomy, text matching, publication/visibility, authoritative availability, stable ordering and empty results.
- Privacy tests prove provider floors, client ceilings, private contacts, exact addresses, coordinates and private moderation fields are ignored and never returned.
- Static architecture checks confirm no Shopping Companion UI, model provider, live inference, embeddings, persistent memory, product/cart/checkout contract or product-ranking logic remains active.
- No marketplace database migration execution, separate Intelligence database provisioning, environment-secret changes, schedule activation or deployment is included.

## 8. Owner and later workflow decisions

The user has explicitly reserved client/provider communications, booking, reservation, deposit and related screens for a later design decision. Those workflows must not be inferred from the old product-shopping Companion or legacy provider-booking implementation.

Any future decision to enable negotiation, persistent memory, personalisation, proactive assistance, notifications or live inference requires a separately reviewed scope and approval.


## 9. Implemented source changes

- `intelligence/contracts/events.mjs` now accepts only the four service-discovery event types defined above.
- `intelligence/database/002_service_discovery_event_contract.sql` is a forward-only constraint migration for the separate Intelligence database. It has not been applied to a hosted database.
- `intelligence/discovery/service-matcher.mjs` provides deterministic category/subcategory filtering, bounded text scoring and stable tie-break ordering over an explicit public projection. It emits only allowlisted service/provider fields and explicit availability when supplied.
- `tests/unit/intelligence/event-ingestion.test.mjs` covers the narrowed event contract while retaining HMAC, request bounds and ingestion security checks.
- `tests/unit/intelligence/service-matcher.test.mjs` covers publication eligibility, taxonomy, ranking stability, privacy projection and non-inferred availability.
- `docs/architecture/SIMATU_INTELLIGENCE_NETWORK_IMPLEMENTATION.md` is now a retirement notice and points to this service-only boundary.

No route wires the matcher into a live search API. No event publisher, Intelligence database, model inference, persistent memory, negotiation, communication, booking, reservation, deposit or payment workflow is activated.
