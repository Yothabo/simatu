# Platform Governance, Provider Onboarding and Admin Consolidation

**Status:** Architecture baseline for implementation
**Branch:** `codex/simatu-work`
**Date:** 2026-12-03

## 1. Purpose

This document defines the next platform architecture phase. It consolidates administration, delegated access, provider onboarding, storefront ownership and analytics without creating another set of disconnected admin screens.

The existing provider foundation and central customer identity remain in place. This phase extends them; it does not replace the existing `stores`, `admins`, `admin_sessions`, `admin_invitations`, provider profile, category participation or provider service records.

## 2. Domain and ownership rules

### 2.1 Marketplace

- Simatu owns the central physical-product catalogue.
- Marketplace product definitions, attributes, product options, inventory, product orders and fulfilment remain platform-level capabilities.
- Provider storefront administrators do not manage or own marketplace products.
- Product analytics are platform-wide and must not be confused with provider service performance.

### 2.2 Service network

- Services are provider-owned records.
- Platform taxonomy defines categories, subcategories and applicable system attributes.
- A provider may supply values for provider-editable attributes but cannot change system definitions or mandatory rules.
- Category participation is a permission to offer services in a category; it is not a product-selling permission.
- Service bookings, requests, quotes and projects remain separate from marketplace orders.

### 2.3 Provider storefronts

- A storefront is the customer-facing profile and service catalogue of a provider tenant.
- A storefront is created from a selected platform category. Category selection is part of the creation/application workflow, not a post-creation repair step.
- Every provider storefront has one primary category. Additional category participation is requested and approved separately.
- The current `stores` UUID remains the provider tenant identity. Existing store IDs and admin relationships must be preserved.
- An approved provider application creates or activates the provider tenant, profile and initial primary category participation in one controlled server-side workflow.
- Existing Yotaabo and Poshies records are not deleted, renamed or automatically published by this phase.

## 3. Public provider application

The public site will expose a **Join the Network** entry point.

An application is not an administrator account and does not create a public storefront immediately.

### Application data

Required baseline fields:

- selected primary marketplace category;
- applicant's full name;
- applicant email and phone;
- business/provider display name;
- short description and business description;
- country and service locality;
- provider type (registered business, independent professional or other supported type);
- consent to application processing and contact about the application.

Optional baseline fields:

- website or social/business URL;
- business registration details where relevant;
- supporting evidence/media where the category requires it.

Category-specific questions must be driven by platform-defined application requirements. Do not hardcode every profession's verification fields into one universal form. Regulated categories may require additional review rules before they can accept applications.

### Application lifecycle

`submitted → in_review → approved`

Alternative transitions: `needs_information`, `rejected`, `withdrawn`.

- Public submissions are rate-limited and validated server-side.
- Applicant contact data is private and never included in public discovery.
- An application does not grant admin access.
- Review decisions are permission-gated and append-only audited.
- Approval provisions the provider storefront from the selected category.
- The applicant receives an invitation to claim/activate the provider owner account; do not create an active admin session merely because an application was approved.
- Rejection and requests for information must retain the application history.

## 4. Administration and delegated access

### 4.1 Platform roles

The platform owner retains unrestricted authority. Delegated platform staff receive only explicitly granted permissions.

Initial permission catalogue:

| Permission | Intended use |
|---|---|
| `discovery.read` | View moodboard and discovery configuration |
| `discovery.manage` | Edit moodboard tiles, placement, media and publishing |
| `marketplace.read` | View central marketplace catalogue and taxonomy |
| `marketplace.manage` | Manage product definitions, categories and catalogue |
| `providers.read` | View provider applications and provider records |
| `providers.review` | Review applications and provider moderation queues |
| `storefronts.read` | View provider storefronts |
| `storefronts.manage` | Create and manage provider storefront records |
| `analytics.business.read` | View commercial and behavioural analytics |
| `analytics.performance.read` | View technical reliability and performance metrics |
| `transactions.read` | View authorized transaction reporting |
| `transactions.manage` | Perform explicitly permitted transaction operations |
| `admin.invites.manage` | Invite, resend, revoke and manage delegated access |
| `audit.read` | View administrative and moderation audit history |

Permissions are additive grants, not job-title checks. A UI/UX analyst may receive discovery read access and selected analytics; a moodboard manager may receive discovery management without marketplace or financial access. A marketplace manager receives marketplace permissions without provider/customer data by default.

### 4.2 Provider administration

- A provider owner is scoped to exactly one provider storefront.
- The provider owner can invite staff for that provider only.
- Store staff roles should be permission-scoped to their provider tenant: service catalogue, profile/presentation, availability, bookings/requests and approved financial views.
- No provider administrator can access another provider's records.
- Platform staff do not become provider owners by virtue of platform permissions.
- Multiple administrators may belong to one provider; the model must not assume one administrator per storefront.

### 4.3 Invitation lifecycle

The repository already has `admin_invitations`, Supabase Auth invitation generation, resend/revoke flows and session tracking. Extend this existing mechanism rather than creating a second invitation subsystem.

Invitations must include the intended role, permission grants and scope. Pending invitations grant no access. Acceptance requires the invited authenticated email to match the invitation. Resending invalidates the prior pending invitation; revocation prevents acceptance. All invitation and grant changes are audited.

A platform staff invitation must never be represented as `super_admin`. A provider staff invitation must carry the provider UUID scope and must not accept a client-supplied tenant scope at acceptance time.

## 5. Authorization implementation contract

- Keep Supabase Auth as the identity provider and `admins` as the administrator membership record.
- Add a normalized permission-grant model rather than encoding dozens of roles in one text column.
- Resolve grants server-side in the shared authorization helper.
- Provide explicit `requirePermission` and `requireStoreAccess` checks for endpoints.
- Super-admin bypass is explicit and audited; platform staff receive only listed grants.
- Store administrators are constrained by the authoritative `admins.store_id`, not request payloads or route slugs.
- Provider-scoped grants include `store_id`; platform grants have no store scope.
- Permission checks are deny-by-default. A frontend-hidden button is not an authorization boundary.
- Permission grant, revoke, role change, invitation acceptance and provider ownership changes are audited.
- Customer PII, private provider locations, payment credentials and secrets are excluded from general analytics permissions.

## 6. Analytics architecture

Analytics is a platform capability, but it has separate data products and access permissions.

### Business and behavioural analytics

- discovery impressions, tile/category interactions and search usage;
- marketplace product views, cart activity, conversion and orders;
- provider applications, service discovery and provider engagement;
- storefront visits and service performance;
- bookings, requests, quote conversion and transaction summaries;
- subscriptions, commissions and campaign performance.

### Technical performance and reliability

- API latency percentiles and error rates;
- database query latency and connection pressure;
- frontend route performance and client errors;
- function failures, timeouts and queue/outbox health;
- availability and incident history.

Business analytics and technical observability must not be mixed into one unrestricted dashboard. Event payloads should be minimized, access controlled and aggregated where individual-level data is not necessary. Customer contact details and private application data are not analytics dimensions.

## 7. Admin workspace consolidation

The admin should be organized as workspaces with contextual views, not a growing list of unrelated screens.

1. **Overview** — platform health, key business indicators and actionable alerts.
2. **Discovery** — moodboard editor, discovery configuration and discovery analytics.
3. **Marketplace** — product catalogue, product definitions, categories, attributes, inventory and product orders.
4. **Service network** — service taxonomy/definitions/attributes, provider applications, category participation and moderation.
5. **Storefronts** — category-first provider creation, provider profiles, service catalogue status and provider administration.
6. **Transactions** — marketplace orders, service bookings, requests, quotes and payments, shown as distinct transaction types.
7. **Analytics** — business/behavioural reporting and technical performance, gated independently.
8. **Administration** — invitations, permission grants, provider staff access and audit history.

Existing components should be embedded or reorganized into these workspaces where responsibilities overlap. Do not duplicate a working editor merely to give it another route. Do not remove legacy product workflows until the data and API dependency audit is complete.

## 8. Implementation sequence

### Phase A — reconcile existing foundations

1. Verify the active work branch and current migration state.
2. Confirm provider migrations 007–010 have been applied to the same database used by local Netlify functions.
3. Resolve the observed `store_marketplace_categories.participation_status` mismatch against actual live schema; do not mask a missing migration with a fallback.
4. Audit current admin navigation, invitation endpoints, activity log and all explicit `super_admin` endpoint checks.

### Phase B — authorization and invitations

1. Add the permission catalogue and scoped grant schema.
2. Extend the shared auth resolver with server-derived permission grants.
3. Add permission-aware invitation creation, acceptance, resend and revocation using the existing invitation records.
4. Add the platform staff invitation UI with selectable, least-privilege permissions.
5. Update each protected endpoint to enforce its permission server-side before exposing the corresponding UI.
6. Add cross-scope authorization tests.

Do not enable a new delegated role until every exposed endpoint in its granted workspace enforces the same permission model.

### Phase C — category-first provider applications

1. Add the private provider application schema and audited lifecycle.
2. Build the public Join the Network application journey.
3. Add the platform review queue inside the Service Network workspace.
4. Provision a provider tenant from the selected primary category on approval.
5. Invite the provider owner; keep the new storefront unpublished until its profile and services pass their review gates.

### Phase D — admin workspace consolidation

1. Recompose existing admin components into the eight workspaces.
2. Remove obsolete hardcoded storefront assumptions and support category-created provider tenants.
3. Add provider-scoped staff invitations and permissions.
4. Preserve legacy records and workflows until replacement coverage is verified.

### Phase E — analytics

1. Define event names and metric semantics before adding dashboards.
2. Separate behavioural/business events from technical telemetry.
3. Add role-gated aggregate reporting.
4. Add retention, privacy and export controls.
5. Validate metrics against source-of-truth transaction records.

## 9. Release and security gates

- Never grant permissions solely because a user can reach a route.
- Never publish a provider based only on application approval.
- Never let a provider select or alter its tenant UUID through the browser.
- Never give a moodboard manager implicit marketplace, customer or finance access.
- Never give analytics users unrestricted raw customer data.
- Never merge into `beta` without explicit owner instruction.
- All implementation work remains on `codex/simatu-work`; `main` and `beta` are not work targets.
