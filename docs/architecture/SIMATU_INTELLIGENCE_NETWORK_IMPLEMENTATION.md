# Simatu Intelligence Network — Implementation Foundation

## Status

**Implementation slice:** SIM-039  
**Status:** Source implementation in progress; hosted integration not activated.  
**Boundary:** Independent Intelligence data plane.  
**Database:** Separate Supabase project required. No marketplace database fallback is permitted.

## 1. Purpose

The Simatu Intelligence Network receives verified marketplace lifecycle facts and turns them into durable, privacy-minimised input for later journey continuity, discovery intelligence and the Shopping Companion.

The first implementation establishes only the event-ingestion foundation. It does not claim that customer memory, AI recommendations, proactive assistance or background intelligence processing are already operational.

## 2. Authority boundaries

The marketplace remains authoritative for product and service identity and canonical facts, prices, promotions, stock and availability, cart and checkout validation, orders, payment state, refunds and fulfilment, provider service and booking state, customer authentication and consent records.

Intelligence is a consumer of immutable facts. It may retain and analyse permitted events, create derived context and propose assistance. It must not write marketplace prices, inventory, orders, payments, bookings or canonical catalogue definitions.

An Intelligence outage must not delay or roll back marketplace commerce. Event publication from commerce will use a durable outbox in a later integration task; the marketplace request path must not synchronously call a model or wait for Intelligence.

## 3. Event contract

Every event uses schema version 1 and contains an event UUID, registered event type, UTC occurrence timestamp, registered source identifier, correlation UUID, optional opaque short-lived session UUID and an event-specific allowlisted payload.

The first event taxonomy covers category and subcategory views, product and service views, cart line changes, checkout start and abandonment, order lifecycle and inventory availability changes.

Payloads are intentionally narrow. Free-form text and arbitrary nested objects are not accepted. Customer names, phone numbers, email addresses, delivery addresses, payment data, raw IP addresses, user-agent strings, direct customer IDs and authentication tokens are not part of the event contract.

A session key is not a customer identity and must not be reused as a cross-visit identity. Stable customer continuity requires a separately approved purpose-specific consent model and a server-generated pseudonymous subject key; it is not enabled by this ingestion slice.

## 4. Source authentication and replay handling

The endpoint accepts server-to-server POST batches only. The caller supplies the source identifier, Unix timestamp and hex HMAC-SHA256 signature in dedicated headers. The signature covers the exact request bytes using timestamp, a period separator and the raw body. Requests outside the five-minute clock-skew window are rejected.

Event IDs are unique per source in the Intelligence database, so retries are idempotent and return accepted/duplicate counts rather than creating duplicate records. The initial implementation uses one shared ingestion secret and an explicit source allowlist. Secret rotation and multiple key IDs are operational follow-up work; secrets must remain server-side.

## 5. Persistence and processing lifecycle

The Intelligence database has its own connection variable, INTELLIGENCE_DATABASE_URL. It never falls back to SUPABASE_DB_RUNTIME_URL or SUPABASE_DB_URL.

The SQL foundation creates a private intelligence schema and an events table. The ingestion role can read and insert events but cannot update or delete them. Row-level security is enabled and forced. A later worker will use a separately scoped role for claim/update transitions, retries and dead-letter handling.

The endpoint records events as pending. It does not call an LLM, embedding model, notification provider or marketplace API.

## 6. Configuration

Required server-only variables:
- INTELLIGENCE_DATABASE_URL: connection string for the separate Intelligence database, using its own restricted intelligence_ingest role. For the shared Supavisor pooler, the username is intelligence_ingest followed by a period and the Intelligence project reference; copy the complete host and connection string from that project's Connect dialog.
- INTELLIGENCE_INGESTION_SECRET: random secret of at least 32 bytes, shared only by approved server-side publishers and the ingestion endpoint.
- INTELLIGENCE_ALLOWED_SOURCES: comma-separated source IDs, initially simatu-marketplace.

Optional:
- INTELLIGENCE_DB_SSL_CA_FILE: explicit PEM CA override; otherwise the bundled Supabase root CA is used.

The SQL file is not applied to any hosted database by this implementation. Provision the separate project, apply the SQL there, set a strong password for the restricted role through a secure operator channel, copy the exact transaction-pooler host and role-qualified username from the Connect dialog, configure preview-only secrets and verify the endpoint before enabling event publishers.

## 7. Activation gates

Before marketplace publishers are connected:
1. Provision and verify a separate non-production Intelligence Supabase project.
2. Apply the SQL only to that project and verify schema/table ownership, RLS, grants and role attributes.
3. Configure preview-only database and HMAC secrets.
4. Test valid, invalid, expired, duplicate and database-unavailable requests.
5. Add an outbox to authoritative marketplace transactions and a retryable publisher. Do not publish purchase or inventory events from browser code.
6. Add explicit privacy-purpose consent and withdrawal enforcement before stable customer-level memory or cross-visit personalisation.
7. Define retention and deletion procedures before retaining any subject-linked event history.

## 8. Deferred capabilities

This foundation does not include marketplace outbox and event publishers, persistent customer identity or cross-visit memory, consent capture and enforcement for AI personalisation, event workers or dead-letter operations, semantic catalogue governance and adaptive copy, ranking and experimentation, LLM/model integration or AI spend controls, proactive restock alerts or cart recovery, Shopping Companion UI, customer controls, admin Intelligence Control Centre, or promotions/advertising orchestration.

These capabilities require separate implementation and verification tasks built on this boundary.
