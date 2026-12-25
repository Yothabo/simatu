# Simatu Intelligence Network — Implementation Foundation

## Status

**Implementation slices:** SIM-039 (verified) and SIM-040 (marketplace outbox implementation).  
**Status:** Source implementation in progress; hosted integration and scheduled publication are not activated.  
**Boundary:** Independent Intelligence data plane.  
**Database:** Separate Supabase project required. No marketplace database fallback is permitted.

## 1. Purpose

The Simatu Intelligence Network receives verified marketplace lifecycle facts and turns them into durable, privacy-minimised input for later journey continuity, discovery intelligence and the Shopping Companion.

The first implementation established the independent event-ingestion foundation. SIM-040 adds transactional marketplace event capture and a protected publisher. These source changes do not mean that the separate Intelligence database, scheduled delivery, customer memory, AI recommendations, proactive assistance or Shopping Companion are operational.

## 2. Authority boundaries

The marketplace remains authoritative for product and service identity and canonical facts, prices, promotions, stock and availability, cart and checkout validation, orders, payment state, refunds and fulfilment, provider service and booking state, customer authentication and consent records.

Intelligence is a consumer of immutable facts. It may retain and analyse permitted events, create derived context and propose assistance. It must not write marketplace prices, inventory, orders, payments, bookings or canonical catalogue definitions.

An Intelligence outage must not delay or roll back marketplace commerce. Order and product-availability transitions are captured by database triggers into a durable marketplace outbox; a separate publisher relays committed events asynchronously. The marketplace request path never synchronously calls a model or waits for Intelligence.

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

The SQL foundation creates a private intelligence schema and an events table. The ingestion role is insert-only and cannot read, update or delete events. Row-level security is enabled and forced. The marketplace outbox publisher uses the marketplace runtime's existing postgres database role to claim rows, update delivery state and apply bounded retries. The separate Intelligence ingestion role remains insert-only. An Intelligence-side processing worker will require a distinct role and processing design.

The endpoint records events as pending. It does not call an LLM, embedding model, notification provider or marketplace API.

## 6. Configuration

Required server-only variables:
- INTELLIGENCE_DATABASE_URL: connection string for the separate Intelligence database, using its own restricted intelligence_ingest role. For the shared Supavisor pooler, the username is intelligence_ingest followed by a period and the Intelligence project reference; copy the complete host and connection string from that project's Connect dialog.
- INTELLIGENCE_INGESTION_SECRET: random secret of at least 32 bytes, shared only by approved server-side publishers and the ingestion endpoint.
- INTELLIGENCE_ALLOWED_SOURCES: comma-separated source IDs, initially simatu-marketplace.
- INTELLIGENCE_INGESTION_URL: HTTPS URL of the independent Intelligence event-ingestion endpoint.
- INTELLIGENCE_PUBLISHER_ENABLED: explicit server-side enable flag; remains false until preview integration tests pass.
- CRON_SECRET: existing server-only Vercel scheduler authentication secret; it is not duplicated or exposed to the browser.

Optional:
- INTELLIGENCE_DB_SSL_CA_FILE: explicit PEM CA override; otherwise the bundled Supabase root CA is used.

The SQL file is not applied to any hosted database by this implementation. Provision the separate project, apply the SQL there, set a strong password for the restricted role through a secure operator channel, copy the exact transaction-pooler host and role-qualified username from the Connect dialog, configure preview-only secrets and verify the endpoint before enabling event publishers.

## 7. Activation gates

Before marketplace publishers are connected:
1. Provision and verify a separate non-production Intelligence Supabase project.
2. Apply the SQL only to that project and verify schema/table ownership, RLS, grants and role attributes.
3. Configure preview-only database and HMAC secrets.
4. Test valid, invalid, expired, duplicate and database-unavailable requests.
5. Apply the marketplace outbox migration only to the approved non-production marketplace database after reviewing its trigger behaviour and role grants. Do not publish purchase or inventory events from browser code.
6. Configure preview-only INTELLIGENCE_INGESTION_URL, INTELLIGENCE_INGESTION_SECRET, INTELLIGENCE_PUBLISHER_ENABLED and CRON_SECRET. Verify signed delivery and retry recovery before enabling the publisher.
7. Configure a non-production schedule only after the endpoint is deployed and verified. Vercel's legacy Cron Jobs execute against production deployments; do not activate them as part of this source-only task.
8. Add explicit privacy-purpose consent and withdrawal enforcement before stable customer-level memory or cross-visit personalisation.
9. Define retention and deletion procedures before retaining any subject-linked event history.

## 8. Deferred capabilities

The source-level marketplace outbox and publisher are now implemented under SIM-040, but remain inactive until the marketplace migration and preview configuration are explicitly applied. The system still does not include persistent customer identity or cross-visit memory, consent capture and enforcement for AI personalisation, Intelligence-side event processing workers, semantic catalogue governance and adaptive copy, learned ranking and experimentation, LLM/model integration or AI spend controls, proactive restock alerts or cart recovery, Shopping Companion UI, customer controls, admin Intelligence Control Centre, or promotions/advertising orchestration.

These capabilities require separate implementation and verification tasks built on this boundary.


## 9. Transactional marketplace outbox

SIM-040 adds `private.marketplace_intelligence_outbox` to the marketplace database. Database triggers write the event row in the same transaction as the authoritative order or inventory state change. If the business transaction rolls back, the event row rolls back with it.

The initial trusted server-side event producers are:
- `order.created` when a non-test marketplace order is inserted.
- `order.paid` when a non-test order transitions to paid.
- `order.cancelled` when a non-test order transitions to cancelled.
- `inventory.availability_changed` when a non-test product's available/unavailable state changes.

The event payload contains only the identifiers and state required by the Intelligence contract. It does not copy customer contact details, delivery addresses, payment references, product prices or free-form admin notes. Synthetic test products and orders are excluded at the database boundary. The order UUID is a pseudonymous transaction reference, not a customer identity; because the marketplace can link it back to an order, it must still be treated as potentially personal information for POPIA, retention and deletion purposes. It must not be reused as a cross-visit customer profile key.

The Vercel publisher claims at most 50 events per invocation using `FOR UPDATE SKIP LOCKED`, a random claim token and a bounded lease. It signs the exact JSON request bytes using the ingestion HMAC contract, sends one bounded request, and acknowledges only when the Intelligence endpoint confirms that inserted plus duplicate event counts equal the submitted batch. Failed sends receive exponential backoff capped at 15 minutes; the eighth failed attempt is dead-lettered. Events that fail the local schema contract are dead-lettered immediately rather than retried as poison messages. A publisher crash after remote acceptance but before local acknowledgement can cause redelivery, which is safe because the Intelligence database enforces unique `(source, event_id)` keys.

The endpoint is protected by `CRON_SECRET` and remains disabled unless `INTELLIGENCE_PUBLISHER_ENABLED=true`. No schedule is registered in this change. Vercel's legacy Cron Jobs execute against production deployments, so scheduled activation is intentionally outside this source-only implementation.

## 10. Open-source component assessment

The following public repositories were inspected as potential building blocks. They are references, not dependencies copied into the application.

| Project | Relevant capability | Assessment |
| --- | --- | --- |
| `Tracardi/tracardi` — https://github.com/Tracardi/tracardi | API-first customer data platform, event collection, profile unification, data modelling and journey personalisation. | Closest functional overlap. It is a separate Python platform and would add a second application stack and operating model. GitHub repository metadata reports no asserted licence, so direct code reuse is not approved by this assessment. |
| `pgmq/pgmq` — https://github.com/pgmq/pgmq | PostgreSQL-native queue with visibility timeouts, message retention and archival. | Strong future fit for Intelligence-side asynchronous processing. Supabase officially documents and supports the extension. It does not replace the marketplace transactional outbox because the event must commit with marketplace state in the marketplace database. |
| `taleland/outbox` — https://github.com/taleland/outbox | Node.js outbox core, publication, retries and retention; Apache-2.0. | Useful design reference. Its supplied PostgreSQL persistence adapter uses MikroORM, while Simatu's server handlers use `pg`; adding MikroORM only for the outbox would increase runtime and dependency complexity. |
| `Zehelein/pg-transactional-outbox` — https://github.com/Zehelein/pg-transactional-outbox | PostgreSQL transactional outbox/inbox with TypeScript and broker examples; MIT. | Useful reference for idempotent consumers and delivery guarantees. The broker integration is not required for the current HTTPS boundary. |
| `miggle711/shopwise` — https://github.com/miggle711/shopwise | E-commerce assistant with semantic search, LangGraph routing, Redis conversation history and persisted user preferences. | Prototype reference for future Shopping Companion workflows. It is a Python/Angular/Elasticsearch/Redis/Docker application and does not yet connect the assistant to its checkout endpoint. |
| `jitsucom/jitsu` — https://github.com/jitsucom/jitsu | MIT-licensed, self-hostable event collection and routing pipeline; Segment alternative. | Mature event-pipeline reference, but it would add a separate event-ingestion service and does not provide Simatu's canonical commerce model, consented journey memory or Shopping Companion. The current outbox-to-Intelligence HTTPS contract is narrower. |
| `mem0ai/mem0` — https://github.com/mem0ai/mem0 | Apache-2.0 memory layer for AI applications, with user/session/agent-scoped memory and semantic retrieval. | Strong future candidate for derived customer preferences and cross-session context. It must remain subordinate to Simatu's canonical records, explicit AI-memory consent, expiry/deletion workflows and provenance; its extraction pipeline must not be treated as factual catalogue truth. | 
| `langchain-ai/langgraphjs` — https://github.com/langchain-ai/langgraphjs | MIT TypeScript framework for stateful agents, durable execution, long-term memory and human-in-the-loop control. | Strong future candidate for orchestrating the Shopping Companion in the existing Node.js/TypeScript stack. It is an orchestration framework, not the customer data store or commerce authority. |

The implementation therefore keeps the marketplace integration in the existing Node.js/PostgreSQL runtime, uses a narrow first-party SQL outbox and HMAC publisher, and reserves PGMQ as a candidate for the independent Intelligence processing queue. No external repository is vendored or installed.


## 11. Customer AI consent boundary (SIM-041)

The customer-account API now exposes an authenticated, purpose-specific AI consent state. The existing append-only `customer_consent_events` ledger is extended with two independent purposes:

- `ai_personalisation`: permission for future behavioural signals to be used for account-level personalisation.
- `ai_persistent_memory`: permission for future cross-session memory retention.

Both purposes default to disabled. Their decisions are recorded with the `in_app` channel, a server-controlled collection source and a server-controlled notice version. They are not inferred from platform marketing, store marketing, service-update consent, order placement or account creation. A withdrawal is a new append-only decision; the latest decision is authoritative.

Only a verified customer account can read or change these controls through `/api/customer-account`. Guests receive no consent-management endpoint and no persistent identity. Account creation unlocks the ability to manage AI preferences, but does not grant either AI purpose. The API deliberately does not accept customer identifiers, channel, collection source or notice version from the browser.

This slice does not emit behavioural Intelligence events, create a customer memory profile, or enable cross-visit personalisation. Existing aggregate discovery analytics remain a separate marketplace analytics purpose and their daily IP/user-agent HMAC must not be reused as an Intelligence identity. Future Intelligence event producers must check the latest purpose decision server-side before accepting or publishing eligible behavioural events; they must reject events after withdrawal and prevent any pending session events from being promoted into personalisation. No browser-unload abandonment event is permitted.

No retention period for subject-linked Intelligence history is approved by this slice. Persistent memory and subject-linked event processing remain disabled until governance approves a retention schedule, withdrawal/deletion handling, notice content and the separate Intelligence processing role. The migration is source-only and has not been applied to any database.


## 12. Customer AI preferences and profile controls (SIM-042)

The marketplace Profile navigation now has a dedicated `/profile` route. Customer access uses the isolated Supabase customer OTP client; it does not share or replace the administrator session. A guest can continue checkout without an account and sees only the phone sign-in/account-creation surface on the profile route. Account settings are returned only after a verified customer session.

Customer-authored AI behaviour settings are stored separately from inferred shopping memory. The initial allowlist is response style (`concise`, `balanced`, `detailed`), proactive assistance and quiet mode. Defaults are balanced responses, proactive assistance off and quiet mode off. The server validates every field and never accepts arbitrary preference objects or free-form instructions.

The profile screen exposes the independent `ai_personalisation` and `ai_persistent_memory` consent purposes from SIM-041. Account creation and preference changes do not grant either purpose. The UI explains that journey telemetry and persistent-memory processing are not active yet; consent records do not themselves activate those systems. No guest profile, cross-visit guest identity, model inference or behavioural event capture is added by this slice.

## 13. Hybrid Shopping Companion architecture (SIM-043)

**Decision:** retain Simatu as the commerce and marketplace authority; use LangGraph.js as the TypeScript workflow orchestrator; retain a provider-neutral model adapter boundary; evaluate PGMQ only for asynchronous work inside the separate Intelligence data plane. Do not adopt Tracardi as a replacement customer-data platform and do not vendor external marketplace code.

### 13.1 Runtime responsibilities

- **Simatu marketplace:** authoritative product and service records, canonical prices, eligibility, availability, cart and checkout validation, orders, provider bookings, customer authentication and consent.
- **Companion API:** authenticated/guest request boundary, input validation, request-size limits, per-session/account rate limits, timeouts, cancellation, response validation and safe error mapping.
- **LangGraph.js:** deterministic workflow orchestration. Graph nodes assemble trusted context, resolve applicable customer preferences, call the model adapter, validate grounded references and produce the response contract. The graph is not a source of commerce truth.
- **Model adapter:** server-only interface for model invocation. Provider-specific SDKs, credentials, model names and transport details remain behind this interface. The initial implementation may provide a disabled adapter that returns a typed not-configured result; it must not silently fall back to a mock model or fabricate answers.
- **Intelligence data plane:** receives permitted events and owns any future derived Intelligence state. It has no write path to marketplace commerce records.

### 13.2 Model-provider boundary

The application must define a provider-neutral TypeScript contract before selecting a provider. The contract must specify the supported request messages, structured response format, token/size ceilings, timeout and cancellation behavior, usage metadata, retry classification and typed provider errors. The provider adapter is instantiated only from server-side environment configuration. No provider key, endpoint credential or privileged configuration may enter browser bundles or client responses.

Do not install a provider-specific SDK or enable live inference until the provider and model are explicitly selected, reviewed for data handling and configured in a non-production environment. The absence of a provider must produce a controlled unavailable response, not a deterministic fake answer.

### 13.3 LangGraph state and privacy rules

The graph should be short-lived and request-scoped for the initial Companion. Its state contains only the current user message, bounded conversation turns supplied for the current session, validated offering references, minimal canonical context, verified customer preference values when authenticated, and validated response output.

- Guest requests must not use a durable checkpointer, stable thread identifier, cross-request profile, or persistent store. Guest context expires with the current browser session and must not be promoted into an account profile on sign-in.
- Registered customer requests may load the saved response-style, proactive-assistance and quiet-mode preferences only after customer authentication is verified server-side.
- Account preferences are customer-authored controls, not inferred memory. They do not grant either AI consent purpose.
- Do not enable LangGraph long-term memory, a persistent checkpointer, Mem0 or another memory store in SIM-043.
- Any later durable checkpointing or memory must be separately designed around purpose-specific consent, retention, withdrawal, deletion, provenance and access controls.

### 13.4 Read-only marketplace tools and grounding

The graph may call only server-owned, read-only context tools. These tools must query the same published/eligible product and service discovery boundaries used by the marketplace, then project a minimal allowlisted context for model consumption.

Never pass supplier costs, provider contact details, private/admin fields, customer contact data, delivery addresses, payment references, raw IP/user-agent data, authentication tokens or arbitrary browser-supplied catalogue facts into model context. The browser may provide a user question and offering identifiers; the server must resolve and validate every identifier and all canonical facts itself.

The model may explain and compare retrieved offerings but cannot establish or alter a canonical fact. Any offering references in the response must be checked against the request's trusted context before returning them. Prices, eligibility, stock, service availability, cart totals and order state must be fetched from authoritative marketplace services when needed; the model must not calculate or invent them as authoritative values.

No graph tool may add/remove cart lines, start checkout, create/update/cancel orders, submit payments, alter bookings, reserve inventory or mutate provider/catalogue records. Commerce actions remain in existing explicit marketplace UI/API flows.

### 13.5 Queue boundary: existing outbox plus PGMQ

The marketplace transactional outbox remains the only source-to-Intelligence delivery boundary for committed marketplace lifecycle facts. Do not replace it with PGMQ and do not add PGMQ to the marketplace database for this purpose.

PGMQ is a candidate for durable asynchronous processing after events have reached the separate Intelligence database: for example, consent-eligible journey aggregation, derived-context refresh, evaluation jobs and other bounded worker tasks. Queue payloads must contain only references to permitted Intelligence records or minimal allowlisted metadata; workers must re-check consent and deletion/withdrawal state before deriving account-linked context.

PGMQ must not be used for synchronous Companion inference, and a queue outage must not block browsing, cart or checkout. No PGMQ extension, queue, worker, schedule or hosted configuration is provisioned by this design decision. Before adoption, verify extension availability and version, database roles, RLS/grants, queue visibility timeout, retry/dead-letter policy, idempotency, archival/retention and worker concurrency in the separate non-production Intelligence project.

Supabase documents PGMQ as a PostgreSQL-native queue with visibility timeouts and message archival: https://supabase.com/docs/guides/queues/pgmq. LangGraph.js documents deterministic and model-driven graph nodes, persistence, streaming and human-in-the-loop orchestration: https://langchain-ai.github.io/langgraphjs/.

### 13.6 SIM-043 implementation sequence and gates

1. Define the Companion HTTP request/response schema and provider-neutral model adapter contract; add contract tests with a disabled adapter.
2. Build server-owned canonical product/service context projections and read-only tool interfaces; test exclusion of private fields and rejection of untrusted offering identifiers.
3. Add a request-scoped LangGraph workflow with deterministic context and policy nodes. Keep guest graph state ephemeral and do not configure a durable checkpointer.
4. Integrate verified customer preferences and quiet/proactive controls without conflating preferences with either consent purpose.
5. Add timeout, cancellation, rate-limit, request-size, structured-output validation and safe provider-failure handling.
6. Add UI integration only after the API contract is stable; preserve guest checkout and existing marketplace flows.
7. Verify no commerce side effects, no guest persistence, no cross-visit state, no provider credential leakage, and no behavioural telemetry. SIM-044 remains responsible for consent-gated journey events.
8. Select and configure a model provider in non-production only after a separate explicit provider decision. Live inference remains disabled until that gate passes.

SIM-043 does not provision a separate Intelligence project, install or enable PGMQ, configure model secrets, apply database migrations, enable publishers or schedules, deploy, or change protected branches. Mem0 and persistent memory remain deferred to a separately approved governance and implementation task.

