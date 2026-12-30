# Simatu Service-Provider Marketplace Strategy

**Strategy baseline:** Service-only rebaseline, 29 December 2026  
**Supersedes:** the dual product-commerce direction and the earlier goods marketplace roadmap.  
**Implementation branch:** `codex/simatu-work`  
**Status:** Owner-approved target architecture; staged implementation in SIM-046–SIM-057.

## 1. Product definition

Simatu is a marketplace for **independent service providers**. It helps providers manage their services, availability, incoming requests and client relationships; it helps clients find an appropriate provider who is available when they need the service and agree on a price.

Simatu is not a physical-goods or digital-goods marketplace. Product catalogues, seller storefronts, shopping carts, product checkout, product inventory and goods fulfilment are out of scope. A service may involve materials or a made-to-measure outcome, but the customer is engaging a provider to perform work—not buying a stocked product through Simatu.

Examples:
- A hairdresser, barber, nail technician or makeup artist offers appointments.
- A plumber, electrician, mechanic or handyman offers callouts and repair work.
- An IT professional offers website design, web development, software development, IT support or networking.
- A tailor offers alterations, bespoke garments and traditional-wear manufacturing as commissioned services.
- A photographer, caterer, tutor, cleaner, designer or personal assistant offers a bookable service.

## 2. Commercial model

### 2.1 One platform commission

The target is **one all-inclusive platform commission per completed booking processed through Simatu**. It covers the platform's service and operating costs; it is not a monthly subscription plus a separate transaction charge.

The commission applies whenever a provider uses Simatu to receive, negotiate, accept, manage or complete a booking, regardless of whether the client is new or a regular client. Simatu does not exempt a booking because the provider already knows the client. A booking arranged privately and never processed through Simatu is outside the platform fee basis.

The percentage is not final. **10% is an illustrative discussion figure only**, not an approved price. The rate must be calculated from infrastructure, payment/top-up processing, support, acquisition, product development, tax, dispute handling, community commitments and a sustainable operating margin. Keep the rate configurable; do not hard-code it across handlers or UI.

### 2.2 Client money stays with the provider

The client pays the provider directly using cash, EFT or a payment link controlled by the provider. Simatu does not collect, hold, split, delay or pay out customer service money. This avoids imposing online checkout and payout delays on providers whose customers commonly pay cash and who may need funds immediately to restock or cover operating costs.

The provider's Simatu commission balance is a separate relationship: it is money/credit the provider uses to settle platform fees. It must never be represented as the customer's payment or the provider's service revenue.

### 2.3 Provider-funded balance and commission hold

The intended ledger lifecycle is:
1. Provider adds funds to their Simatu commission balance when needed; no speculative minimum top-up is required.
2. When a provider accepts a request, Simatu reserves the estimated commission against available balance. The provider sees the agreed service price, commission and net amount before accepting.
3. When completion is confirmed under the booking policy, the reserved commission is captured as earned platform commission.
4. When the booking expires or is cancelled, the hold is released. When disputed, the hold remains pending until a documented resolution.
5. Unused provider balance remains available to the provider, subject to legally reviewed terms.

The R50 grace line/overdraft is removed. Do not create a negative-balance grace allowance. If available balance cannot cover a live booking's commission, show the exact amount required to top up before acceptance. Avoid arbitrary top-up minimums. The top-up payment channel, provider credit/refund treatment and any debt recovery policy remain subject to Phase 0 legal and operational review.

### 2.4 Monthly statements and allocation transparency

Every provider receives a monthly statement containing:
- bookings processed through Simatu, including new and returning clients;
- agreed service value recorded for each booking (not represented as money collected by Simatu);
- commission assessed per booking, holds, captures, releases and reversals;
- provider top-ups, opening balance and closing balance;
- the high-level allocation of platform commission.

The provider-facing allocation labels should be understandable, for example:
- Platform infrastructure and operations;
- Discovery and provider/client acquisition;
- Community development;
- Provider promotions and benefits;
- Platform sustainability and reinvestment.

The provider does not need the internal vendor-level breakdown. Internally, every allocation must be traceable to a cost centre and supporting ledger entry. Infrastructure can be further analysed into Supabase, Vercel, domains, messaging, monitoring, support and other costs, but those details belong in internal management reporting.

Community allocations must be separately tracked. Disbursements—such as helping a newly certified provider onboard, obtain tools/resources or receive training—need an eligibility policy, approval, evidence and a public aggregate impact report. Do not advertise a fixed community percentage until the unit economics and legal/accounting treatment are approved. Allocation percentages must sum to 100% of the single commission and be versioned so historical statements do not change when future allocation rules change.

## 3. Provider and service domain

The core entities are:
- **Provider:** an individual professional or a provider business.
- **Provider member:** an owner, worker, assistant or authorised manager associated with a provider business.
- **Service category/subcategory:** the taxonomy used for discovery and eligibility.
- **Service offering:** provider-owned service definition, scope, price basis, duration, delivery mode, capacity and negotiation settings.
- **Provider location/coverage:** salon, workshop, home-visit area, remote service area or mobile coverage.
- **Availability:** working hours, blocked time, exceptions, travel buffers, people and resource capacity.
- **Service request:** client need, service, area/radius, time window, delivery mode, notes and optional private budget.
- **Booking:** the accepted agreement, provider, client, agreed scope, agreed price, slot and state history.
- **Commission ledger:** provider-funded balance, holds, captures, releases, allocations and statements.
- **Guest lead:** a minimal, purpose-limited enquiry or booking lead that can exist without a full customer account.

A provider can be a sole operator or a business with several workers/resources. Do not use storefront, seller, product owner, stock or checkout concepts as substitutes for provider identity. The existing `stores` table is a legacy tenant implementation; migrate its provider data and foreign keys to canonical provider ownership before dropping it. Do not simply drop it: provider services and bookings currently reference it.

## 4. Complete service taxonomy

All categories and subcategories can exist in the application from the beginning. They share the same provider, service, availability, request, booking and commission engine. Launch sequencing is configuration—not separate code. Each category and subcategory must support independent switches for discovery visibility, provider onboarding, service publishing, booking/request acceptance and waitlisting. Negotiation can also be enabled per category/service.

| Category | Service subcategories (initial taxonomy) |
|---|---|
| **Beauty & Grooming** | Hair styling and treatment; barbering; braiding and protective styles; nails and nail art; makeup; skincare treatments; lashes and brows; waxing and grooming; massage and beauty therapy where appropriately qualified. |
| **Home & Property** | Plumbing; electrical; handyman callouts; carpentry and joinery; painting; roofing and waterproofing; appliance repair; furniture assembly; interior design; property maintenance; pest control. |
| **Technology & Digital** | Website design; web development; software and app development; IT support; computer and phone repair; networking and Wi-Fi; cybersecurity; cloud and hosting support; data and automation; digital setup and training. |
| **African & Traditional** | Handyman services and practical repairs; traditional tailoring; traditional-wear design and made-to-measure manufacturing; beadwork; cultural attire styling; traditional craft commissions; ceremonial preparation; cultural event services; heritage and cultural consulting; African textile craft and handiwork. |
| **Fashion & Textile Services** | Clothing alterations; bespoke tailoring; garment construction; pattern making; sewing services; embroidery; textile repair; fashion design; wardrobe styling; costume design; garment fitting. |
| **Automotive** | Mechanical repairs; vehicle diagnostics; auto electrical; tyre and wheel services; mobile detailing; car washing; vehicle inspections; roadside assistance; towing; vehicle customisation. |
| **Events & Entertainment** | Event planning; coordination; DJ services; MC/hosting; sound and lighting; event setup; decor and styling; venue coordination; performers; event equipment operation. |
| **Food & Catering** | Event catering; private chef; meal preparation; baking for events; mobile food service; barista service; food preparation classes; kitchen staffing. No packaged-goods storefront. |
| **Education & Skills** | Academic tutoring; exam preparation; language lessons; music lessons; coding and digital literacy; vocational training; professional coaching; skills workshops; mentorship. |
| **Health & Wellness** | Licensed clinical services; physiotherapy; counselling and therapy; occupational therapy; personal training; fitness coaching; wellness consultations; nutrition services; massage therapy. Regulated scopes require verified eligibility. |
| **Professional & Business** | Accounting; bookkeeping; tax preparation; legal consultation; business registration support; HR services; recruitment; business consulting; admin support; compliance services. Regulated advice requires credentials. |
| **Transport & Moving** | Local transport; private driver; airport transfer; moving services; furniture removal; courier services; delivery services; vehicle-with-driver hire; packing and relocation assistance. |
| **Kids & Family** | Babysitting; nanny services; childcare; after-school care; maternity and newborn support; family assistance; elderly companionship and non-clinical support; supervised activity services. Apply safeguarding checks. |
| **Pets & Animal Care** | Pet grooming; dog walking; pet sitting; pet training; boarding; animal transport; veterinary services where licensed; basic animal care. |
| **Creative & Media** | Photography; videography; editing; graphic design; branding; illustration; copywriting; content production; music production; voice-over; animation; printing coordination as a service. |
| **Cleaning & Hygiene** | Home cleaning; office cleaning; deep cleaning; move-in/move-out cleaning; laundry and ironing; upholstery cleaning; sanitation; waste removal; hygiene services. |
| **Agriculture & Outdoor** | Gardening; landscaping; lawn care; tree care; irrigation; fencing; farm labour; crop support; outdoor maintenance; agricultural equipment operation. |
| **Lifestyle & Personal Assistance** | Personal assistant; errands; home organisation; concierge; event assistance; personal shopping as a service; travel planning; household support; non-clinical personal assistance. |

Category membership is a discovery and governance taxonomy, not a claim that every service is legally unrestricted. Regulated services must have category-specific eligibility and credential checks. Goods, inventory, packaged products and digital downloads are not service subcategories.

## 5. Moodboard and discovery

The Moodboard remains the primary discovery surface, but it becomes service-led. The SIM-047 implementation has removed customer product discovery/detail, cart and checkout surfaces while retaining the kinetic tile/gesture foundation. The current category labels still come from legacy goods taxonomy and the category panel intentionally shows a provider-listing empty state; SIM-050 replaces those labels and connects service-provider results. Do not restore product catalogue requests to bridge this temporary state.
- category tiles represent types of services, not products for sale;
- category pages show providers and their bookable service offerings;
- service cards communicate service, price basis/range, delivery mode, area, availability and meaningful trust facts;
- clients can search across categories and subcategories without switching to a different commerce subsystem;
- the same data model powers all categories.

Organic matching order:
1. Eligibility: service match, coverage, legal requirements, lead time, delivery mode and capacity.
2. Availability state: available, waitlist or unavailable.
3. Soonest suitable time.
4. Nearest suitable provider, using the requested location/radius.
5. Rotation among materially equivalent providers to distribute exposure.

Do not calculate a hidden quality score. Ratings and reliability facts may be shown transparently with sample-size context; new providers must be labelled as new rather than treated as zero-rated. Declining a request is free and has no ranking penalty. Unanswered requests expire. Paid placement is disabled at launch; if ever added, it must be clearly labelled and must not masquerade as organic ranking.

## 6. Request feed and booking flow

The request flow borrows the inDrive-style two-sided marketplace pattern:
1. Client submits service, area/radius, preferred time window, delivery mode, notes and optional budget.
2. Simatu matches eligible providers and sends a request to them.
3. Provider cards show the service, general area (not exact address), time window, listed/agreed proposal, estimated platform commission, provider net amount, distance, any disclosed trust facts and request expiry.
4. Provider can accept, decline or propose a price where negotiation is enabled.
5. First valid acceptance wins through an atomic database transition; other providers see that the request has been taken.
6. Exact address and direct contact are released only after acceptance and appropriate client consent.
7. The booking records the agreed service, scope, time, delivery mode, price, cancellation terms and commission basis.

The first release should keep the flow simple and reliable: accept, decline and one provider price proposal/counter where enabled. No fake scarcity, coercive countdowns or ranking penalties for declining. Expiry is operational, not a psychological pressure mechanism.

## 7. Negotiation and Intelligence

No model provider has been selected or configured. Live LLM inference is therefore disabled and must remain disabled while the core service marketplace is being rebuilt.

The initial discovery engine is deterministic and auditable. If negotiation is enabled, begin with rules rather than an LLM:
- provider opts in per service and defines a private floor;
- client may provide a private budget ceiling;
- the system checks whether an agreement range exists before asking either party to negotiate;
- proposed prices stay within the provider's permitted range and the client's declared ceiling unless the client explicitly revises it;
- provider floor and client ceiling are never exposed to the other party;
- both parties explicitly accept the final price and service terms;
- negotiation rounds are bounded and recorded;
- no personalised pricing, fake scarcity, hidden anchoring or silent autonomous acceptance.

An LLM may later help phrase a proposal or summarise an agreement, but it must not set authoritative prices, alter availability, accept a booking, make a payment decision or bypass the booking API. It is a later, independently switchable capability—not a prerequisite for launch.

Preserve reusable Intelligence infrastructure only where it supports service events, consent and operational analysis. Remove shopping Companion prompts, product/cart context and product-only event contracts. Persistent memory remains disabled unless separately consented and governed.

## 8. Commission allocation and audit model

Use a double-entry ledger. The provider's available balance, held commission and captured commission must reconcile. A booking can produce at most one hold and one capture; retries must be idempotent. Cancellation, expiry and disputes produce explicit release or adjustment entries, never silent balance edits.

The single commission allocation is versioned by effective date. A booking uses the allocation version active when its commission is captured. Each allocation row references the commission transaction and a cost centre. The monthly statement is generated from ledger entries, not manually assembled totals.

Community money is not a marketing label. It requires a ring-fenced allocation ledger, programme rules, approval evidence, disbursement records and public aggregate reporting. Do not claim a community contribution percentage until the allocation policy is costed and approved.

## 9. Current-state database assessment

The connected active Simatu Supabase project is `tudcfupmilawoakmsrum` in `eu-west-1`. The source audit and live table inventory show a mixed legacy database. Aggregate counts below are current inspection evidence, not a promise that records cannot change before migration:

| Existing area | Inspected records | Target disposition |
|---|---:|---|
| Marketplace products | 208 | Retire after SIM-049 backend API retirement; customer UI removed in SIM-047 |
| Product variants | 197 | Retire |
| Marketplace product attribute values | 1,431 | Retire |
| Marketplace orders and order items | 299 / 299 | Clear synthetic commerce data, then retire |
| Simulated payment attempts | 291 | Retire |
| Marketplace inventory balances/reservations/movements | 209 / 275 / 1,466 | Retire |
| Product image credits | 195 | Retire after media-reference audit |
| Product discovery events/daily metrics | 2,589 / 1,113 | Retire product-only metrics |
| Product attribute rules | 538 | Retire |
| Provider services/prices | 7 / 7 | Test/draft records; migrate service model, then clear or recreate as fixtures |
| Provider service bookings | 24 | Test bookings; clear after confirming all are synthetic |
| Service availability rules | 35 | Inspect and migrate to canonical provider ownership |
| Provider profile rows | 2 | Review as draft/test identities; do not publish as real providers without confirmation |
| Legacy stores | 2 | Migrate to provider tenants; do not drop before FK migration |
| Admin identities | 2 | Preserve active Super Admin; retire inactive Store Admin after dependency review |
| Admin activity history | 577 | Preserve as security/audit history |
| Admin invitations | 6 | Inspect state; expire/revoke stale invitations without deleting audit evidence |
| Admin sessions | 58 | Revoke stale sessions as part of admin cleanup; preserve current Super Admin access |
| Customer accounts/profiles | 0 / 0 | Preserve guest lead capability, not product-account/cart flows |

The current category/subcategory data contains product concepts such as clothing, furniture, digital downloads, pharmaceuticals and pet food alongside service categories. It must be replaced with the 18-category service taxonomy. Service rows currently reference the same mixed category tables, so migrate service references before deleting product categories.

The `stores` table is not merely a storefront table today: provider services, provider bookings, provider profiles, provider staff/resources and admin scoping reference it. The target model is `providers` and provider memberships. Migrate all service and admin references first; only then remove the legacy store table and store-only admin roles.

## 10. Preserve, transform and retire

### Preserve or rebuild as a reusable foundation
- Supabase Auth system and the active platform Super Admin identity.
- Platform administrator authentication, invitations, server-side authorization and audit history.
- Provider identity, provider membership and service tenancy (migrated away from store naming).
- Service offerings, service prices, media, locations, coverage, people, resources, availability and bookings.
- Guest lead capture and consent/retention controls.
- Shared media delivery, notifications, Resend delivery, Vercel runtime and operational observability.
- Generic Intelligence event/outbox infrastructure only where it is service-relevant and privacy compliant.

### Retire after callers and foreign keys are removed
- Product catalogues, product variants, product attributes and product image credits.
- Product inventory, reservations, movements and supplier-cost projections.
- Product orders, order items, payments, refunds and checkout idempotency records.
- Storefronts, store product listings, direct sales and goods receipts.
- Shopping cart state and product checkout UI/API routes.
- Product-only discovery ranking, tiles, events, metrics, fixture generators and test suites.
- Product-specific storage objects/buckets after provider media separation is proven.
- Product-only guest/customer order claiming and shopping account conversion.

Do not delete Supabase Auth system tables, the active Super Admin, admin audit history, provider media, provider bookings or generic service foundations. Do not drop `stores` until all provider and admin foreign keys are migrated.

## 11. South African policy and legal review

Before charging providers or enabling wallet top-ups, obtain South African legal and accounting advice on:
- POPIA controller/operator responsibilities, consent, access, correction, deletion, retention and data-subject requests;
- CPA applicability, cancellation terms, service disputes, credit validity and refundability of provider-funded wallet balances;
- whether provider prepaid commission credit creates stored-value, payment-service, e-money or other regulatory obligations;
- VAT and income-tax treatment of commission, provider credit and community allocations;
- independent-contractor classification and whether actual platform controls match the contract;
- regulated service eligibility, credentials, home visits, safety and incident reporting;
- AI negotiation disclosures and the requirement for explicit human agreement by both parties.

Do not represent the wallet as non-refundable or legally exempt from financial regulation until reviewed. Do not store unnecessary health or other sensitive personal information in service notes.

## 12. Delivery sequence and gates

The implementation is split into bounded tasks:
1. **SIM-046 — Strategy baseline:** record the service-only commercial model, current-state evidence and migration sequence.
2. **SIM-047 — Customer shopping UI retirement:** implemented and CI-verified on `codex/simatu-work` at `b2df3c788e8886692f759c60d49942b1b7b2fb31`; removed customer product discovery/detail, cart and checkout UI while preserving the Moodboard foundation, profile, guest lead and provider entrypoints. Shared admin dependencies remain until SIM-048/SIM-049.
3. **SIM-048 — Admin commerce retirement:** remove product/order/inventory/customer admin screens while preserving provider and platform administration.
4. **SIM-049 — Backend commerce retirement:** remove product APIs, route dispatch, Netlify mirrors and product-only helpers while preserving provider APIs and required reservation expiry until data cleanup.
5. **SIM-050 — Moodboard and taxonomy:** seed all 18 service categories/subcategories and implement launch switches and service discovery.
6. **SIM-051 — Provider tenancy and booking feed:** migrate store-scoped service foundations to canonical providers and implement the request/accept lifecycle.
7. **SIM-052 — Commission ledger:** provider-funded balance, reservation/capture/release, allocation ledger and monthly statements.
8. **SIM-053 — Guest leads and admin boundaries:** retain purpose-limited guest leads and administrator invitation/security lifecycle.
9. **SIM-054 — Service Intelligence:** deterministic discovery and optional rules-based negotiation; no live LLM.
10. **SIM-055 — Database retirement:** after application dependencies are removed, clear synthetic commerce records and drop obsolete schema in FK-safe order in the active non-production Simatu project.
11. **SIM-056/SIM-057 — Trust, safety, policy, analytics and unit economics.
12. **SIM-058 — Vercel runtime completion:** verify remaining service/API parity and retire legacy Netlify runtime code after all routes and schedules are accounted for.

No Production deployment, Beta integration, protected-branch operation or unrelated Supabase project mutation is part of this plan. The owner explicitly waived a backup for the authorized non-production reset; the migration must still be dependency-checked, transactional where possible, logged and verified. Do not use that waiver as permission to delete the active Super Admin or reusable provider/security data.

## 13. Decisions still open

- Final commission percentage and the effective-date/versioning policy.
- Internal allocation percentages and community programme governance.
- Top-up channel and processing-fee economics for providers; client payment remains direct.
- Whether insufficient provider balance blocks acceptance immediately or permits a separately approved settlement window; no R50 grace line or overdraft is assumed.
- Initial launch geography, provider recruitment owner, pilot budget and stop date.
- Provider verification levels by category and regulated-service rules.
- Exact guest lead retention and deletion periods.
- Whether negotiation is enabled in the first pilot or switched on after the basic request feed is proven.
- Legal treatment of provider wallet credit and community allocations.

These are configuration/business/legal decisions, not reasons to create separate implementations for every category.
