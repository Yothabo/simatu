# Simatu Marketplace Product & Service Architecture

**Status:** Proposed architecture — owner review required before schema implementation  
**Branch:** `codex/simatu-work`  
**Scope:** Marketplace catalogue, product/service classification, attributes, provider discovery, service fulfilment and compatibility with existing commerce  
**Supersedes:** No existing approved product-core or taxonomy governance specification. This document extends and reconciles them.

## 1. Executive decision

Simatu will operate **one marketplace discovery and catalogue experience with distinct product and service operational domains**.

The architecture has four boundaries:

1. **Shared marketplace offering contract:** common identity for discovery, classification, publication, media, search, promotion and reviews.
2. **Product Core:** authoritative product identity, product attributes, variants and product fulfilment characteristics.
3. **Service domain:** provider-delivered work, appointment services, on-demand jobs, consultations, projects, recurring work and experiences.
4. **Commerce and operations:** product orders, inventory, service bookings, requests, project delivery, payments and historical transaction records.

A service is not a product with a service flag. Product stock, variants and fulfilment are not interchangeable with service availability, capacity, booking and delivery.

### 1.1 Product identity decision

The existing Product Core transition plan remains authoritative:

- `public.marketplace_products` is the candidate canonical product identity to evolve.
- `public.store_product_listings` is the store-specific commercial listing foundation.
- `public.products` is legacy store-owned catalogue infrastructure and must not become the target identity model.
- No third competing product identity or name/SKU-based crosswalk will be created.

A shared offering identity is a **domain-level contract** across product and service. If persisted as a common supertype in a later stage, existing product UUIDs must be preserved: each existing `marketplace_products.id` becomes the same UUID as its shared offering ID, and `marketplace_products` becomes a product subtype. It must not create a second independent product identity.

The common identity migration is a separate, gated change. Do not introduce it until the product-core persistence transition has been reviewed against all consumers and the provider ownership model is settled.

### 1.2 Service identity decision

A marketplace service is a provider-owned service definition. It has its own service configuration and lifecycle. It must not depend on a product row existing.

A service provider must be discoverable even when they have no products. Provider identity and provider category participation must therefore be independent of product listings.

### 1.3 After-care decision

After-care is a **reusable service capability and relationship**, not a separate service engine or mandatory top-level category.

It may be:
- included in an original service;
- sold as an add-on;
- booked as a follow-up;
- delivered as maintenance for a prior service or installation;
- offered as ongoing support;
- offered independently where it makes sense.

It may relate to a service, product installation, or project. The system must preserve the originating offering and customer relationship where applicable.

## 2. Existing repository foundations and constraints

The following are present in the audited branch snapshot:

| Existing asset | Current role | Architectural treatment |
|---|---|---|
| `public.marketplace_products` | Independent marketplace product records | Evolve toward Product Core; preserve IDs and API compatibility during transition |
| `public.marketplace_product_variants` | Product variants, SKU, options and price | Retain; use stable variant identity and retirement rather than destructive replacement |
| `public.marketplace_orders` / `marketplace_order_items` | Product order and historical line snapshots | Preserve; do not turn product order lines into service bookings |
| `public.store_product_listings` | Store-specific product price, status and presentation | Retain and complete; inventory remains separately owned |
| `product_attribute_definitions` | Legacy/system/store/product and marketplace-product definitions | Compatibility foundation only; do not extend its current owner-scope model to represent taxonomy inheritance |
| `marketplace_product_attribute_values` | Marketplace product attribute values | Retain during migration; converge on governed offering values after data and API audit |
| `marketplace_categories` / `marketplace_subcategories` | Platform-owned discovery taxonomy | Authoritative taxonomy; do not recreate store-specific marketplace taxonomies |
| `src/domain/marketplace/types.ts` | Conceptual business, offering, attribute and service contracts | Align and harden against persisted contracts |
| `src/shared/products/productCore.types.ts` | Product Core and Store Listing TypeScript contracts | Preserve as target product-core direction |
| `simatu_platform_services` | Simatu-owned internal platform services | Keep separate from seller/provider services in the public marketplace |

Important current gaps:

- The marketplace product API writes directly to `marketplace_products`; it stores per-product attribute definitions under `scope='marketplace'`.
- The existing marketplace scope means an attribute definition belongs to one marketplace product. It does not mean that the attribute applies to a category or subcategory.
- No category/subcategory attribute applicability rule tables were found in the audited migrations.
- The SQL and TypeScript attribute type contracts differ: SQL/API use `select`, while the domain model uses `single_select`.
- The public marketplace business discovery query currently derives business eligibility through store category assignments and legacy `public.products` listings. This prevents service-only providers from being independently discoverable.
- Product checkout currently validates and snapshots product/variant lines only.
- The product update API deletes and recreates variants. Historical order-item foreign keys can prevent deletion of variants already referenced by orders.
- The service domain TypeScript interfaces are not evidence of a persisted service catalogue or operational booking system.
- `simatu_platform_services` represents services Simatu provides to stores. It is not a marketplace seller-service catalogue.
- Taxonomy governance says restricted category access is not production-ready. A frontend age acknowledgement is not age verification.

These constraints are migration requirements, not reasons to discard existing working foundations.

## 3. Shared marketplace offering contract

The shared offering contract defines fields and behaviours common to every discoverable item, regardless of whether it is a product or service.

### 3.1 Common fields

The logical contract must cover:

| Field | Purpose |
|---|---|
| Offering ID | Stable marketplace identity |
| Offering kind | `product` or `service`; experience is a service specialization |
| Provider/business reference | The accountable seller or service provider |
| Name and description | Shared customer-facing identity |
| Category and subcategory | Platform-owned classification |
| Media | Ordered, accessible media references and alt text |
| Publication status | Draft, pending review, active, suspended or retired |
| Marketplace visibility | Discovery eligibility, distinct from publication status |
| Storefront/channel visibility | Channel-specific presentation, not source identity |
| Marketplace eligibility | Submitted, under review, eligible, rejected or suspended |
| Attributes | Governed typed characteristics |
| Created/updated metadata | Auditability and lifecycle |

The common contract must not own product stock, booking schedules, project milestones or other domain-specific operational data.

### 3.2 Identity and provider ownership

The provider identity must support a business or an individual professional operating on the marketplace. It must not assume that every provider is one of the platform's own storefronts.

Before adding provider foreign keys, inspect the live identity, user, store and organisation schemas and settle:
- whether an individual can publish directly;
- whether a business profile can have multiple users;
- whether one provider can operate multiple service locations;
- whether an existing store is a provider, a sales channel, or both;
- which actor owns the source offering and who may edit it.

Do not use an unchecked polymorphic `owner_type + owner_id` reference. Use explicit, constrained relationships once the identity model is confirmed.

### 3.3 Product and service separation

The logical offering is the shared discovery unit. Product and service records remain domain-specific subtypes.

**Product domain**
- physical;
- digital;
- made-to-order.

**Service domain**
- appointment;
- on-demand job;
- consultation;
- project;
- recurring service;
- experience/activity.

The customer-facing kind can remain product/service/experience for UI compatibility, but experience must use the service operational domain rather than a third fulfilment engine.

## 4. Product domain

### 4.1 Product Core

Product Core owns:
- product name, description and authoritative identity;
- brand/manufacturer references where applicable;
- shared category/subcategory classification;
- governed product attributes;
- product and variant media;
- variant definitions and identifiers;
- product lifecycle status;
- product fulfilment classification: physical, digital or made-to-order.

Product Core does **not** own:
- store-specific price or promotional price;
- store listing status;
- per-store stock balances;
- inventory movements or reservations;
- cart, checkout or order state;
- channel-specific merchandising flags.

### 4.2 Variants

Variants represent selectable product configurations such as size, colour, volume or model.

Rules:
- variant IDs are stable;
- an existing variant referenced by an order must never be physically deleted as part of an ordinary product edit;
- edits must update the existing variant where identity is unchanged;
- removed variants must be retired/inactivated;
- order items retain immutable snapshots of name, SKU, selected options and price;
- SKU uniqueness scope must be explicit and tested.

A variant-defining attribute can generate selectable variants, but an attribute must not automatically create variants unless the product type and administrator workflow require it.

### 4.3 Product fulfilment

Physical products use inventory and fulfilment operations. Digital products use controlled file/access delivery and entitlement records. Made-to-order products require production lead time and order-specific fulfilment state.

These fulfilment types must not be represented as service bookings.

## 5. Service domain

### 5.1 Service delivery models

Service delivery model describes how the work is requested and fulfilled. It is not a category.

| Delivery model | Examples | Primary workflow |
|---|---|---|
| Appointment | Nails, makeup application, massage, hair appointment | Select service/package, provider/resource, duration and time |
| On-demand job | Plumber, electrician, emergency repair, mobile mechanic | Submit job details and location; provider accepts, declines or quotes |
| Consultation | Business consultation, professional advice | Book a session or request a paid consultation |
| Project | Software development, branding, website implementation | Brief, discovery, quotation, agreement, milestones and delivery |
| Recurring | Cleaning, maintenance, bookkeeping, ongoing support | Agreement plus repeat schedule and service instances |
| Experience | Tours, activities, hosted experiences | Session/date, capacity, participant count and location |

A provider may expose more than one delivery model for the same service family. For example, a plumber can offer emergency call-outs, scheduled maintenance and project-based installations.

### 5.2 Service record responsibilities

A service definition must support:

- provider ownership;
- service title, description and media;
- category/subcategory and governed attributes;
- service delivery model;
- duration or estimated effort where relevant;
- delivery modes: at provider, at customer, remote, hybrid or venue-based;
- service locations and geographic coverage;
- provider/team/resource requirements;
- capacity and participant limits;
- booking/request approval rules;
- cancellation, rescheduling and no-show policies;
- pricing model and quote requirements;
- service lifecycle and publication state.

The service definition is not a booking. Availability and customer engagements are separate records.

### 5.3 Pricing models

Support at minimum:

- fixed;
- hourly;
- per person;
- starting at;
- quotation required;
- package;
- recurring/contract pricing.

Price must include currency and the applicable unit or billing basis. A quotation-required service may be published without a final fixed price.

The pricing model must not be inferred from a numeric price alone. Service pricing must support a quote workflow and customer-approved quote version.

### 5.4 Service operational records

Create operational records only for the corresponding delivery model:

| Logical entity | Responsibility |
|---|---|
| Service availability | Weekly provider/resource schedules, exceptions, closures and booking windows |
| Service location | Provider locations, mobile coverage and remote delivery configuration |
| Service provider assignment | People, teams and qualified providers permitted to deliver a service |
| Service resource | Rooms, chairs, equipment or other capacity-constrained resources |
| Service booking | Requested/held/confirmed appointment or experience reservation |
| Service request | On-demand job, customer brief, assessment and quotation |
| Service project | Scope, agreement, milestones, deliverables and acceptance |
| Recurring agreement/schedule | Contract terms and generation of repeat service instances |
| Service engagement | Execution record for an accepted service instance |
| Service review | Customer feedback linked to a completed engagement |

Availability must not be stored as a product attribute or unvalidated JSON schedule. Booking conflicts and capacity must be checked transactionally by the backend.

### 5.5 Booking lifecycle

Appointments and experiences should support:

`draft → requested → held → confirmed → completed`

Alternative terminal or exception states include:
- declined;
- cancelled;
- expired;
- rescheduled;
- no-show.

A temporary hold must have an expiry and must not permanently consume availability. Confirmation must revalidate provider/resource availability and capacity within a transaction.

### 5.6 On-demand job lifecycle

A job request should support:

`submitted → assessing → quote_pending → quoted → accepted → scheduled → in_progress → completed`

It must also support declined, cancelled and expired states. A quote must record scope, price, validity, assumptions and customer acceptance.

### 5.7 Project lifecycle

A project must have a customer brief, scope, quote/contract version, milestones, deliverables, due dates, status, change requests and acceptance evidence. Milestones are not product variants and must not be encoded as service attributes.

### 5.8 After-care and service relationships

Use a typed relationship between offerings or engagements:

- `included_with`;
- `add_on`;
- `follow_up`;
- `maintenance_for`;
- `support_for`;
- `prerequisite_for`.

The relationship must support optionality, inclusion/price terms, timing rules, applicability and active status.

Examples:
- nail treatment → included after-care instructions;
- makeup application → optional follow-up appointment;
- plumbing installation → maintenance inspection;
- software project → post-launch support contract;
- product installation → maintenance service.

After-care can be a separately purchasable service. The relationship does not make it mandatory or free by default.

## 6. Attribute architecture

### 6.1 Definition and applicability are separate

One governed attribute definition is reusable across categories. Category and subcategory rules determine where it applies.

Do not create a separate attribute definition for every category merely to make it required in one place. Do not use definition ownership scope as a substitute for category inheritance.

### 6.2 Canonical value types

Adopt one type contract across SQL, API and TypeScript:

- `text`;
- `number`;
- `boolean`;
- `date`;
- `measurement`;
- `single_select`;
- `multi_select`.

The existing SQL/API `select` value must be migrated or accepted through a temporary compatibility adapter. New code must use `single_select`.

A measurement is a structured value containing numeric value and unit. Unit conversion and allowed units must be governed; do not store measurement as arbitrary display text.

### 6.3 Applicability rule

Use one rule model with a required category and optional subcategory:
- category set, subcategory null = category-level rule;
- category and subcategory set = subcategory-level override/addition.

The database must enforce that the selected subcategory belongs to the selected category.

Rule properties:
- offering kind: product or service;
- required;
- searchable;
- filterable;
- visible on card;
- visible in detail;
- customer-selectable/filter option;
- variant-defining;
- validation override;
- sort order;
- active status.

Subcategory rules inherit category rules. A subcategory may override permitted properties, but cannot silently weaken platform-level safety or data-integrity constraints.

### 6.4 Resolution order

For an offering:
1. Load active system attribute definitions.
2. Apply applicable category rules for its offering kind.
3. Apply subcategory rules and explicit overrides.
4. Validate values against the resolved definition and options.
5. Validate variant values separately where applicable.
6. Persist values against the canonical offering/product/service identity.

The resolved schema must be deterministic and versionable. Existing values must not become invalid merely because an administrator changes a label or deactivates an option. Retired options remain readable for historical records.

### 6.5 Operational data is not attributes

Use attributes for descriptive/filterable characteristics. Use dedicated tables for:
- availability and schedules;
- bookings and requests;
- project milestones;
- stock and inventory;
- prices and quotes;
- provider qualifications and assignments;
- geographic service coverage where spatial queries are required.

JSON is appropriate for bounded, typed attribute values or extensible metadata. It is not a substitute for relational operational state.

## 7. Taxonomy audit and offering-type classification

The current source taxonomy contains 18 discovery destinations: 17 general destinations plus the age-restricted destination. It contains 87 subcategory tiles across 15 categories. Technology and African Culture & Heritage currently have no curated subcategory tiles. The restricted destination has no public subcategory catalogue and must remain gated until backend controls are complete.

The route key `spaces` maps to database category slug `home-living`. The legacy `living` route alias remains supported. The category ID/slug mapping must be centralized rather than reimplemented in API handlers.

The following is the recommended allowed-kind configuration for the existing 87 subcategories. It is a classification proposal for the new taxonomy configuration, not a claim that these kinds are already stored in the database.

| Category | Subcategory | Allowed offering kinds |
|---|---|---|
| Fashion | Clothing | Product |
| Fashion | Streetwear | Product |
| Fashion | Footwear | Product |
| Fashion | Bags | Product |
| Fashion | Modest Fashion | Product |
| Fashion | Vintage & Resale | Product |
| Home & Living | Furniture | Product |
| Home & Living | Lighting | Product |
| Home & Living | Home Decor | Product |
| Home & Living | Textiles | Product |
| Home & Living | Interior Design | Service |
| Home & Living | Storage & Organisation | Product |
| Home & Living | Kitchen & Dining | Product |
| Home & Living | Bedding & Bath | Product |
| Home & Living | Household Essentials | Product |
| Home & Living | Plants & Gardening | Product, Service |
| Home & Living | Cleaning | Product, Service |
| Beauty & Care | Skincare | Product |
| Beauty & Care | Makeup | Product, Service |
| Beauty & Care | Haircare | Product, Service |
| Beauty & Care | Fragrance | Product |
| Beauty & Care | Nails | Product, Service |
| Beauty & Care | Beauty Treatments | Service |
| Sport & Fitness | Gym & Fitness | Product, Service |
| Sport & Fitness | Sportswear | Product |
| Sport & Fitness | Outdoor & Adventure | Product |
| Sport & Fitness | Cycling | Product, Service |
| Sport & Fitness | Sports Equipment | Product |
| Sport & Fitness | Coaching & Training | Service |
| Food & Drink | Bakery & Treats | Product |
| Food & Drink | Specialty Food | Product |
| Food & Drink | Coffee & Drinks | Product |
| Food & Drink | Catering & Meal Preparation | Service |
| Food & Drink | Dining & Food Experiences | Service |
| Automotive | Mobile Detailing | Service |
| Automotive | Car Wash | Service |
| Automotive | Car Care Products | Product |
| Automotive | Vehicle Accessories | Product |
| Automotive | Repairs & Mechanics | Service |
| Automotive | Wheels & Tyres | Product, Service |
| Automotive | Vehicle Customisation | Service |
| Automotive | Auto Electrical | Service |
| Pets & Animals | Pet Food & Treats | Product |
| Pets & Animals | Pet Accessories | Product |
| Pets & Animals | Pet Toys | Product |
| Pets & Animals | Pet Grooming & Care | Product, Service |
| Pets & Animals | Pet Services | Service |
| Kids & Family | Baby & Maternity | Product |
| Kids & Family | Kids Clothing | Product |
| Kids & Family | Toys & Games | Product |
| Kids & Family | School & Learning | Product, Service |
| Kids & Family | Nursery & Baby Room | Product |
| Art & Creativity | Art Supplies | Product |
| Art & Creativity | Craft Supplies | Product |
| Art & Creativity | Stationery | Product |
| Art & Creativity | Music & Instruments | Product |
| Art & Creativity | Creative Services | Service |
| Events & Celebrations | Party Supplies | Product |
| Events & Celebrations | Weddings | Product, Service |
| Events & Celebrations | Event Decor & Styling | Product, Service |
| Events & Celebrations | Venues | Service |
| Events & Celebrations | Event Services | Service |
| Hobbies & Collecting | Collectibles | Product |
| Hobbies & Collecting | Tabletop & Collectible Games | Product |
| Hobbies & Collecting | Books & Reading | Product |
| Hobbies & Collecting | Models & Building Kits | Product |
| Hobbies & Collecting | Hobby Supplies | Product |
| Local & Personal Services | Home Services | Service |
| Local & Personal Services | Salon & Grooming Services | Service |
| Local & Personal Services | Professional Services | Service |
| Local & Personal Services | Photography & Video | Service |
| Local & Personal Services | Lessons & Education | Service |
| Local & Personal Services | Wellness & Personal Training | Service |
| Local & Personal Services | Tech Repair & Support | Service |
| Travel & Experiences | Accommodation | Service |
| Travel & Experiences | Tours & Activities | Experience |
| Travel & Experiences | Local Experiences | Experience |
| Travel & Experiences | Travel Essentials | Product |
| Business Services | Business Support | Service |
| Business Services | Marketing & Media | Service |
| Business Services | Finance & Accounting | Service |
| Business Services | Legal Services | Service |
| Business Services | Property Services | Service |
| Digital Products | Digital Downloads | Product |
| Digital Products | Software & Apps | Product |
| Digital Products | Courses & Learning | Product, Service |
| Digital Products | Design Assets | Product |

Allowed kinds are not exclusive of future expansion. For example, a course can be a downloadable digital product, a live instructor-led service, or both as separate offerings. The admin must select the actual offering kind; a mixed subcategory must not force one.

### 7.1 Technology and culture taxonomy backlog

Do not seed guessed nodes directly into production. Prepare and review these candidate subcategories:

**Technology**
- Phones & Accessories;
- Computers & Laptops;
- Audio;
- Gaming & Consoles;
- Wearables & Smart Devices;
- Cameras & Imaging;
- Components & Networking;
- Tech Repair & Support (service).

**African Culture & Heritage**
- Traditional Clothing & Adornment;
- Heritage Crafts & Art;
- Music & Instruments;
- Books & Media;
- Cultural Experiences & Events;
- Heritage Food & Culinary Products.

Review these against existing category definitions and avoid duplicating Art & Creativity, Events, Food & Drink, Fashion or Hobbies. Culture may also be represented as a secondary discovery placement or cultural-context attribute when the primary customer intent belongs elsewhere.

### 7.2 Age-restricted taxonomy

Age-restricted is an audience policy boundary, not an ordinary general discovery category. It must remain unavailable to public search, recommendations, category browsing and direct API access until server-side age assurance, provider eligibility, content moderation, purchase policy and applicable legal checks are implemented. A frontend confirmation checkbox is not an access control.

## 8. Category and subcategory attribute examples

These are starting examples for the attribute dictionary; the final required/filterable settings are defined by the rule configuration.

| Subcategory | Product/service attributes |
|---|---|
| Clothing | size, colour, material, fit, care instructions |
| Footwear | shoe size, material, fastening, sole type |
| Furniture | material, dimensions, weight, assembly required |
| Skincare | skin type, ingredients, volume, skin concern |
| Makeup service | application style, occasion, duration, travel availability |
| Nails service | treatment type, duration, removal included, appointment location |
| Massage | massage type, duration, pressure preference, delivery location |
| Plumbing | job type, property type, service area, emergency availability |
| Business consultation | specialty, session duration, delivery mode, target business stage |
| Software development | project type, supported platforms, technologies, engagement model |
| Catering | cuisine, guest capacity, dietary capability, delivery/setup |
| Accommodation | property type, guest capacity, check-in/out rules, amenities |
| Digital course | subject, level, format, language, access duration |

Service-specific examples such as duration may be descriptive attributes, but bookable duration, provider schedules and actual appointment slots remain structured operational records.

## 9. Discovery, search and provider discovery

Discovery must query one normalized offering read model/API that can return products and services without forcing them into one operational table.

The read model must expose:
- offering ID and kind;
- provider identity and provider display information;
- category/subcategory;
- title, description and media;
- resolved card attributes;
- price presentation or quote-required indicator;
- service delivery summary where relevant;
- publication/eligibility state;
- ranking and promotion metadata.

Provider discovery must not depend on the existence of a legacy product row. A service-only provider with an approved category assignment and at least one eligible service must be discoverable.

Search must apply offering kind and audience restrictions server-side. Restricted content must never leak through direct-ID fetches, search suggestions, recommendation candidates or cached responses.

## 10. Commerce and transaction boundaries

### 10.1 Products

Existing product cart, checkout, order, variant and order-item contracts remain product-only during the transition. Preserve the existing order IDs and snapshots.

Store-specific price and availability belong to store listings and inventory. The current direct marketplace order path must be treated as a compatibility channel until the commerce ownership model and price source are settled.

### 10.2 Services

Service engagement is not a product order line. A service booking, job request or project must retain its own:
- customer and provider references;
- accepted scope;
- service date/time or delivery period;
- price/quote snapshot;
- cancellation/refund terms;
- status and audit history.

Payments may later use a shared payment/settlement abstraction, but a shared payment record must not collapse service fulfilment into product fulfilment.

### 10.3 Mixed cart

Do not implement mixed product/service checkout until the transaction orchestration, payment capture, cancellations, refunds, fulfilment, provider settlement and partial-failure behaviour are specified. A single checkout may eventually coordinate multiple domain transactions, but each domain retains its own lifecycle.

## 11. Security and governance requirements

- All writes are authenticated and authorized server-side.
- Store admins may manage only their own listings and permitted provider records.
- Platform administrators may manage taxonomy and global attribute definitions according to explicit permissions.
- Provider staff access must be scoped to the provider, service, location and assigned engagement.
- Public clients receive only published, eligible, audience-permitted fields.
- Attribute definitions and applicability rules are versioned/audited.
- Price, quote, booking and order snapshots are immutable after acceptance except through explicit adjustment records.
- Service availability and booking conflict checks are transactional.
- Provider location and customer address data are protected and not exposed as general public profile data.
- Restricted listings are denied by default until the full backend enforcement path exists.
- Internal Simatu-to-store shared services remain separate from customer-facing marketplace services.

## 12. Migration and implementation sequence

No destructive migration or data rewrite is authorized by this specification alone.

### Phase 0 — evidence and schema reconciliation
1. Read the live database schema, constraints, indexes, triggers, RLS and grants for products, marketplace products, variants, listings, orders, stores, users and taxonomy.
2. Reconcile both `database/migrations` and `supabase/migrations` histories and document the authoritative application order. Do not replay or move old migrations blindly.
3. Trace all consumers of `public.products`, `marketplace_products`, variants, store listings, cart, POS, inventory, order history and discovery.
4. Confirm provider/business identity and ownership model.
5. Capture pre-migration counts and backups.

### Phase 1 — taxonomy and attribute contract
1. Approve the category/subcategory allowed-kind matrix.
2. Review Technology and Culture subcategory candidates.
3. Keep restricted taxonomy gated.
4. Normalize the attribute type contract.
5. Add category/subcategory applicability rules and inheritance resolution.
6. Add typed validation and option integrity tests.

### Phase 2 — Product Core compatibility
1. Complete the existing Product Core and Store Listing transition plan.
2. Preserve product and variant UUIDs.
3. Separate source identity from store price, publication and inventory.
4. Fix variant update semantics to retire referenced variants rather than delete them.
5. Keep old API response compatibility until every consumer is migrated.

### Phase 3 — service catalogue foundation
1. Add provider/service identity and ownership.
2. Add service definitions and delivery-model validation.
3. Add service pricing, locations, service areas and provider/resource assignments.
4. Add after-care and service relationship records.
5. Add service-specific attribute values using the shared attribute rules.

### Phase 4 — service operations
1. Availability schedules and exceptions.
2. Appointment and experience bookings.
3. On-demand service requests and quotation workflow.
4. Project scopes, milestones and acceptance.
5. Recurring agreements and service instances.
6. Payment/refund integration after lifecycle rules are approved.

### Phase 5 — admin and discovery
1. Dynamic product/service creation forms driven by category rules.
2. Provider management and service publishing.
3. Unified discovery read model and service-only provider discovery.
4. Search/filter/ranking support for both kinds.
5. Marketplace cards and detail pages with kind-specific actions.

### Phase 6 — regression and retirement gates
1. Product create/edit/variant/order regression.
2. Store listing and inventory isolation regression.
3. Service booking/request/project lifecycle tests.
4. Provider authorization and direct-ID access tests.
5. Attribute inheritance and validation tests.
6. Restricted-content and audience policy tests.
7. Retire legacy consumers only after all dependent workflows pass and retirement is explicitly approved.

## 13. Required acceptance criteria

The architecture is ready for implementation only when:

- There is one canonical product identity and no competing product table.
- A service can be created, published and discovered without creating a product.
- One provider can offer multiple service delivery models.
- A mixed subcategory can contain product and service offerings.
- Category rules and subcategory overrides resolve deterministically.
- Attribute types and validation match across database, API and TypeScript.
- After-care can be included, sold separately, or linked to a prior service/product/project.
- Service bookings, jobs and projects have separate operational lifecycles.
- Product variants referenced by orders cannot be destructively deleted.
- Provider discovery does not depend on legacy product records.
- Product orders and historical snapshots remain intact.
- Restricted listings remain inaccessible until server-side enforcement is complete.
- Store, provider and platform permissions are enforced by the backend.

## 14. Explicit non-goals for the first implementation

- Replacing the current product order system in one migration.
- Automatically matching legacy products by name or SKU.
- Creating fake products to represent services.
- Treating after-care as a top-level category or separate engine.
- Implementing mixed cart checkout before transaction orchestration is specified.
- Rewriting existing store categories or legacy product rows.
- Opening the restricted catalogue based only on a frontend age checkbox.
- Treating internal Simatu platform services as marketplace provider services.

## 15. Source specifications and implementation references

- `docs/architecture/product-catalogue/SIMATU_PRODUCT_CORE_PERSISTENCE_TRANSITION_PLAN.md`
- `docs/architecture/product-catalogue/PRODUCT_DATA_MODEL.md`
- `docs/architecture/PRODUCT_CATALOGUE_ARCHITECTURE.md`
- `docs/MARKETPLACE_TAXONOMY_GOVERNANCE.md`
- `src/domain/marketplace/types.ts`
- `src/shared/products/productCore.types.ts`
- `database/migrations/20261127_001_product_attribute_engine_foundation.sql`
- `database/migrations/20261127_002_marketplace_independent_products.sql`
- `database/migrations/20261127_004_marketplace_orders.sql`
- `database/migrations/20261127_006_store_product_listings_foundation.sql`
- `database/migrations/20261127_007_simatu_platform_services_foundation.sql`
- `supabase/migrations/20261126130000_create_platform_marketplace_categories.sql`
- `supabase/migrations/20261126150000_create_marketplace_subcategories.sql`
- `supabase/migrations/20261126160000_seed_marketplace_subcategories.sql`
- `supabase/migrations/20261128120000_align_store_products_to_shared_marketplace_taxonomy.sql`
