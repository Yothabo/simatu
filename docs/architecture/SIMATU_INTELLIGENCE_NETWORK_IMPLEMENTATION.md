# Simatu Intelligence Network — Retired Shopping Architecture

**Status:** Historical product-shopping design retired by SIM-054 and the service-only marketplace reset.

This document's former Shopping Companion, product catalogue, cart, checkout, order, inventory, product ranking, customer profiling and persistent-memory architecture is not an active Simatu product specification. Do not implement or reactivate those capabilities from this document.

## Current boundary

Simatu is a service-provider-only marketplace. Intelligence is limited to an optional, isolated foundation for service discovery:

- A finite event allowlist for category views, subcategory views, service views and service-search submissions.
- No raw search text, customer identity, contact details, exact addresses, precise coordinates, private budgets, provider floors, message bodies or booking/transaction data in event payloads.
- Deterministic, auditable matching over an explicitly allowlisted public projection of published services and active providers.
- Exact taxonomy filtering, bounded text matching and stable tie-break ordering.
- No hidden provider-quality ranking, personalised willingness-to-pay, fake scarcity, ads or coercive prompts.
- No live model inference, model-provider credentials, embeddings, learned ranking, persistent memory or customer profiling.

The independent Intelligence ingestion boundary remains inactive until a separately reviewed non-production project and configuration are approved. The forward migration in `intelligence/database/002_service_discovery_event_contract.sql` narrows the event constraint; the original `001_event_ingestion.sql` is historical and must not be rewritten.

## Explicitly deferred

Client/provider communications, messages, booking, reservation, deposits, cancellation, refunds, disputes, payments, negotiation interfaces and related client/provider screens are reserved for a later owner-led design. No Intelligence task may infer or recreate those workflows from this retired document.

## Authoritative current design

See `docs/architecture/SIM-054_SERVICE_DISCOVERY_INTELLIGENCE_REBASELINE.md` for the bounded service-discovery contract, implementation scope and verification requirements.
