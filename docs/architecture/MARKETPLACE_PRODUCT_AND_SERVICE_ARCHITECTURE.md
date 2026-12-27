
- Parent-product values and purchasable-variant values have separate owners. Rules marked `is_variant_defining` are edited and persisted against stable `marketplace_variant_id` values in `marketplace_variant_attribute_values`; they must not be duplicated in `marketplace_product_attribute_values`.
- Public variant projections expose the active variant ID, display name and price plus only attributes allowed by the resolved `show_in_detail` rule. Raw `options`, SKU, supplier cost and internal variant metadata remain administrative.
- Variant edits update rows by stable ID, preserve existing IDs, and retire omitted rows. The composite foreign key binds each variant attribute to the same parent product as its variant.
- Verified-only values remain unpublished unless the latest verification event is `verified` and its value snapshot matches the current value. Ordinary product edits preserve verified-only variant values and their audit events.
- The admin product form separates customer-facing `public_description` from administrator-only `description` notes. Public API projections select only `public_description`; they never fall back to legacy internal notes.
# Simatu Marketplace Product & Service Architecture

**Status:** Owner-approved current-phase architecture — schema implementation remains gated  
**Branch:** `codex/simatu-work`  
**Scope:** Service-provider storefronts, provider discovery and service fulfilment; Simatu-owned marketplace products; taxonomy, attributes and compatibility with existing commerce  
**Supersedes:** No existing approved product-core or taxonomy governance specification. This document extends and reconciles them.

> **Authority notice (2026-12-27):** Product ownership, store selling, discovery visibility, checkout-channel eligibility, multi-store cart/order boundaries and the approved delivery sequence are governed by [Simatu Unified Marketplace and Commerce Architecture Baseline](SIMATU_UNIFIED_MARKETPLACE_COMMERCE_BASELINE.md). Where this historical document describes stores as service-only, excludes store-owned products, or couples marketplace visibility to checkout eligibility, that wording is superseded. Provider services and bookings remain a separate domain. This notice does not authorise schema changes or migration execution.

## 1. Executive decision

Simatu will operate a marketplace with two deliberately separate commercial domains:

1. **Simatu product marketplace:** Simatu owns and sells the current product catalogue. Product identity, variants, product discovery, cart, checkout, inventory/fulfilment policy and product orders belong to the platform marketplace.
2. **Service-provider storefronts:** storefronts such as Yotaabo and Poshies represent service providers. They present provider profiles and services, and support enquiries, bookings, quotations and service delivery. They are not product-selling stores in this phase.

The architecture has four boundaries:

1. **Provider storefront and identity:** the accountable service provider, its public storefront, staff access and service-category participation.
2. **Product Core:** the platform-owned product identity, attributes, variants and product fulfilment characteristics.
3. **Service domain:** provider-owned service definitions, appointment services, on-demand jobs, consultations, projects, recurring work and experiences.
4. **Commerce and operations:** platform product orders and inventory remain separate from provider service bookings, requests, projects, payments and historical service engagements.

A service is not a product with a service flag. A provider storefront is not a product seller in the current phase. Product stock, variants and fulfilment are not interchangeable with service availability, capacity, booking and delivery.

### 1.0 Current-phase business rules

- Every current `stores` record represents a service-provider storefront/tenant, not a seller of marketplace products.
- `admins.store_id` continues to scope provider administration to that storefront. The existing platform-level administrator remains separately scoped.
- `marketplace_products` is the platform-owned product catalogue. Current products do not belong to Yotaabo, Poshies or another provider storefront.
- Providers publish service definitions through a provider service catalogue. Provider discovery and category participation must work without legacy product rows.
- Product checkout and product orders remain platform marketplace workflows. Service bookings and engagements remain provider workflows.
- Third-party product sellers, store-owned product listings, seller inventory, seller fulfilment, commission and settlement are future capabilities and are explicitly out of scope for this phase.
- Do not deploy `store_product_listings` as part of the current provider/service implementation. Its existing migration is deferred and must be revisited only when third-party product-selling stores are approved.
- The deferred SQL file at `database/migrations/20261127_006_store_product_listings_foundation.sql` is preserved unchanged as historical implementation evidence. It is not part of `supabase/migrations`, but repository operators can execute files from `database/migrations` manually with `psql`; therefore its presence must not be mistaken for approval to apply it.
- Do not execute, copy into an active migration directory, or build application dependencies on that SQL. The Netlify Beta-to-Supabase database mapping and deployment-wide schema state remain unverified. Confirm those facts before deciding whether the file can be moved to a permanent retired archive.
- No table, row, index, constraint, grant or policy is to be dropped as part of this retirement assessment. If the table exists in any intended environment, a separate forward migration requires dependency inventory, non-empty-data safeguards and explicit owner approval.

For the current phase, retain the existing `stores` table and its IDs as the provider storefront/tenant identity. Do not introduce a second provider identity table without a demonstrated requirement. Before implementation, confirm the authorization and lifecycle requirements for provider staff, multiple locations and individual professionals; extend the provider model explicitly if those requirements cannot safely fit the existing tenant relationship.

### 1.1 Product identity decision

The existing Product Core transition plan remains authoritative, with its seller-listing stage deferred:

- `public.marketplace_products` is the canonical platform product identity to evolve.
- Simatu is the seller for current marketplace products; they are not listed by provider storefronts.
- `public.store_product_listings` is a proposed future seller-store listing foundation only. It is not part of the current phase and must not be deployed now.
- `public.products` is legacy store-associated catalogue infrastructure and must not become the target marketplace product identity model. Its existing operational and inventory dependencies must be preserved during any later retirement.
- No third competing product identity or name/SKU-based crosswalk will be created.

A shared offering identity is a **domain-level contract** across product and service. If persisted as a common supertype in a later stage, existing product UUIDs must be preserved: each existing `marketplace_products.id` becomes the same UUID as its shared offering ID, and `marketplace_products` becomes a product subtype. It must not create a second independent product identity.

The common identity migration is a separate, gated change. Do not introduce it until the product-core persistence transition has been reviewed against all consumers and the provider ownership model is settled.

### 1.2 Service identity decision

A marketplace service is owned by a service-provider storefront (`stores.id`) in the current phase. It has its own service configuration and lifecycle. It must not depend on a product row existing.

A provider must be discoverable when it has eligible services even if it has no legacy `products` rows. Provider identity and provider category participation are therefore independent of product listings. `store_marketplace_categories` is to be treated as provider service-category participation, not permission to sell marketplace products.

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
| `public.store_product_listings` | Proposed future seller-store product listing | Deferred; do not deploy for provider storefronts in this phase |
| `product_attribute_definitions` | Legacy/system/store/product and marketplace-product definitions | Compatibility foundation only; do not extend its current owner-scope model to represent taxonomy inheritance |
| `marketplace_product_attribute_values` | Marketplace product attribute values | Retain during migration; converge on governed offering values after data and API audit |
| `marketplace_categories` / `marketplace_subcategories` | Platform-owned discovery taxonomy | Authoritative taxonomy; do not recreate store-specific marketplace taxonomies |
| `src/domain/marketplace/types.ts` | Conceptual business, offering, attribute and service contracts | Align and harden against persisted contracts |
| `src/shared/products/productCore.types.ts` | Product Core and Store Listing TypeScript contracts | Preserve as target product-core direction |
| `simatu_platform_services` | Simatu-owned internal platform services | Keep separate from seller/provider services in the public marketplace |

Important current gaps:

- The marketplace product API writes directly to `marketplace_products`; it stores per-product attribute definitions under `scope='marketplace'`.
- The existing marketplace scope means an attribute definition belongs to one marketplace product. It does not mean that the attribute applies to a category or subcategory.
- `marketplace_attribute_rules` now provides reusable category-level and subcategory-level bindings for system attribute definitions. Public and admin API consumers must resolve these rules; definition scope alone is not a visibility or applicability policy.
- The SQL and TypeScript attribute type contracts differ: SQL/API use `select`, while the domain model uses `single_select`.
- The public marketplace business discovery query currently derives business eligibility through store category assignments and legacy `public.products` listings. This prevents service-only providers from being independently discoverable.
- Product checkout currently validates and snapshots product/variant lines only.
- Product edits must reconcile variants by stable IDs and retire omitted variants; historical order-item and inventory references must remain attached.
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

**Current-phase decision:** `public.stores` is the provider storefront/tenant identity. Each current storefront represents a service provider. `admins.store_id` remains the provider-administration boundary, and platform administrators remain separately scoped. Service definitions reference the provider storefront through a real foreign key; they do not reference product listings.

Do not create a parallel `marketplace_providers` identity table in the first implementation unless a concrete requirement proves that a provider must exist independently of a storefront. The audited live schema has no separate user, business, organisation or membership model, so adding one now would create an ungrounded identity layer.

The Phase 1 design must still define:
- provider profile fields and public/private profile boundaries;
- whether one provider storefront can have multiple service locations;
- how provider staff are authorized, given the current `admins.store_id` model;
- whether an individual professional can be represented as a provider storefront;
- how provider suspension, transfer and closure affect services and active engagements.

If individual providers or multi-user membership require a distinct identity later, introduce it through explicit, constrained foreign keys and a reviewed migration. Do not use an unchecked polymorphic `owner_type + owner_id` reference.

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

### 6.6 Implemented marketplace product attribute governance

The current marketplace product API now uses the following enforced boundary:

- \`product_attribute_definitions\` with \`scope='system'\` contains reusable typed definitions.
- \`marketplace_attribute_rules\` binds definitions to a category and optionally a subcategory. The most-specific active subcategory rule takes precedence over the category rule.
- The admin product editor loads applicable definitions from a super-admin-only endpoint and renders fields from their stored data type and validation metadata.
- Product writes for system definitions require an active matching category/subcategory rule. The server validates against the definition and rule-level validation override; client-provided labels and data types do not establish applicability.
- Public product detail attributes are returned only when the resolved rule enables \`show_in_detail\`. Card attributes are returned separately when \`show_on_card\` is enabled.
- Definitions marked \`verifiedOnly\` are withheld from public projections. The admin editor identifies these as verification-gated and does not allow ordinary product editing to publish them.
- Product-specific definitions under \`scope='marketplace'\` remain administrator-only; they do not become public merely because they are attached to a marketplace product.
- Package sizes are not stored as a generic product attribute editor field. Purchasable size/volume options belong to the product-variant model and require variant-specific price and inventory.

Customer-facing copy is stored separately in \`marketplace_products.public_description\`. The legacy \`description\` column is retained as administrator-only internal notes and must never be selected by public catalogue projections. The migration introducing \`public_description\` must be applied to each intended environment before deploying API code that reads or writes the new column.

Still outstanding:
- a formal verification workflow for verified-only values, including verifier identity and audit history;
- verify the category-driven admin variant editor and its persistence against stable variant IDs, then enforce duplicate option-combination prevention and confirm inventory/order references remain attached when variants are retired;
- migration of existing product descriptions into curated public copy, based only on reviewed source material;
- convergence of SQL/API \`select\` and TypeScript \`single_select\` value types;
- regression coverage for every public consumer, search index and persisted cart payload.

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

Discovery must present two kinds of marketplace destinations through a consistent customer experience while preserving distinct ownership and APIs:

- **Products:** query the Simatu-owned `marketplace_products` catalogue. Provider storefronts do not own, list or sell these products in the current phase.
- **Services and providers:** query provider storefronts and their provider-owned service definitions. Provider eligibility is based on provider status, service-category participation and eligible published services—not on product records.

A normalized discovery read model may combine the two result sets for search and presentation, but it must not imply shared ownership or shared transaction lifecycles.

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

Provider discovery must not depend on the existence of a legacy product row. A service-only provider with an approved service-category assignment and at least one eligible published service must be discoverable. `store_marketplace_categories` must be governed as provider category participation for this purpose; it must not be interpreted as a seller-product listing permission.

Search must apply offering kind and audience restrictions server-side. Restricted content must never leak through direct-ID fetches, search suggestions, recommendation candidates or cached responses.

## 10. Commerce and transaction boundaries

### 10.1 Products

Existing product cart, checkout, order, variant and order-item contracts remain product-only. Simatu is the seller for the current platform-owned `marketplace_products` catalogue. Preserve existing product and order IDs and snapshots.

Current product price and product availability/fulfilment are platform marketplace concerns. Do not route them through Yotaabo, Poshies or other provider storefronts, and do not create provider product listings or seller inventory in this phase. The legacy `public.products` data and inventory/POS workflows remain compatibility infrastructure for their existing consumers; they are not the source of current marketplace product ownership.

The proposed `store_product_listings` migration is deferred until a separately approved phase introduces third-party product-selling stores. Do not apply or extend it as part of provider service work.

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

No destructive migration or data rewrite is authorized by this specification alone. The owner-approved business model in this document authorizes architecture and implementation planning, not automatic production migration execution.

### Phase 0 — evidence and schema reconciliation (completed as a read-only audit)
1. Read the live database schema, constraints, indexes, triggers, RLS and grants for products, marketplace products, variants, listings, orders, stores, admins and taxonomy.
2. Reconcile the visible migration directories and identify migration-history gaps. No migration ledger or complete application history was found; do not replay old migrations blindly.
3. Trace the known consumers of `public.products`, `marketplace_products`, variants, store listings, cart, POS, inventory, order history and discovery.
4. Record the owner decision: current `stores` are service-provider storefronts; Simatu owns and sells marketplace products; third-party product-selling stores are deferred.
5. Preserve the live schema as deployment truth and capture counts before any future migration.

### Phase 1 — provider and service architecture (next implementation phase)
1. Treat `stores` as the current provider storefront/tenant identity and preserve `admins.store_id` authorization boundaries.
2. Define provider profile/publication state and provider category participation without product dependencies.
3. Design the provider-owned service catalogue, delivery models, service pricing and service attributes.
4. Define service locations, coverage, provider staff/resource assignments and the authorization model.
5. Define after-care/service relationships and the separate booking, request, quotation, project and recurring-service lifecycles.
6. Design service-only provider discovery and remove its dependency on legacy `products`.
7. Specify RLS, server-side authorization, audit events and public/private data boundaries before implementation.

### Phase 2 — taxonomy and attribute contract
1. Review and approve the category/subcategory allowed-kind matrix for both platform products and provider services.
2. Review Technology and Culture subcategory candidates.
3. Keep restricted taxonomy gated.
4. Correct the marketplace attribute scope constraint defect and normalize the attribute type contract (`select` compatibility to `single_select`).
5. Add category/subcategory applicability rules and deterministic inheritance resolution.
6. Add typed validation, option integrity and authorization tests.

### Phase 3 — platform Product Core compatibility
1. Evolve `marketplace_products` as the single canonical platform product identity.
2. Preserve product and variant UUIDs.
3. Keep current marketplace product pricing and selling under Simatu's platform commerce domain.
4. Fix variant update semantics to retire referenced variants rather than delete them.
5. Keep old API response compatibility until every consumer is migrated.
6. Do not deploy `store_product_listings`; its seller-store capability is deferred.

### Phase 4 — service catalogue foundation
1. Add provider-owned service definitions referencing `stores` with explicit foreign keys.
2. Add service delivery-model validation and service pricing.
3. Add service locations, service areas and provider/resource assignments.
4. Add after-care and service relationship records.
5. Add service-specific attribute values using the shared attribute rules.

### Phase 5 — service operations
1. Availability schedules and exceptions.
2. Appointment and experience bookings.
3. On-demand service requests and quotation workflow.
4. Project scopes, milestones and acceptance.
5. Recurring agreements and service instances.
6. Payment/refund integration after lifecycle rules are approved.

### Phase 6 — admin and discovery
1. Dynamic product/service creation forms driven by category rules.
2. Provider management and service publishing.
3. Unified discovery read model and service-only provider discovery.
4. Search/filter/ranking support for both kinds.
5. Marketplace cards and detail pages with kind-specific actions.

### Phase 7 — regression and retirement gates
1. Product create/edit/variant/order regression.
2. Store listing and inventory isolation regression.
3. Service booking/request/project lifecycle tests.
4. Provider authorization and direct-ID access tests.
5. Attribute inheritance and validation tests.
6. Restricted-content and audience policy tests.
7. Retire legacy consumers only after all dependent workflows pass and retirement is explicitly approved.

## 13. Required acceptance criteria

The architecture is ready for implementation only when:

- There is one canonical platform product identity and no competing product table.
- Current provider storefronts do not own or sell marketplace products.
- Simatu-owned marketplace products can be discovered and purchased without a provider storefront listing.
- A service can be created, published and discovered under a provider storefront without creating a product.
- Provider discovery works without legacy product rows.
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

- Third-party product-selling stores, seller accounts and seller-owned product listings.
- Deploying or using `store_product_listings` for current provider storefronts.
- Store-specific marketplace product prices, seller inventory, seller fulfilment, seller commission or settlement.
- Replacing the current product order system in one migration.
- Automatically matching legacy products by name or SKU.
- Creating fake products to represent services.
- Treating after-care as a top-level category or separate engine.
- Implementing mixed cart checkout before transaction orchestration is specified.
- Rewriting existing store categories or legacy product rows.
- Making Yotaabo, Poshies or another provider storefront a product seller in this phase.
- Opening the restricted catalogue based only on a frontend age checkbox.
- Treating internal Simatu platform services as marketplace provider services.

## 15. Source specifications and implementation references

- `docs/architecture/PROVIDER_AND_SERVICE_DATA_MODEL.md` (Phase 1 provider/service relational design)
- `docs/architecture/product-catalogue/SIMATU_PRODUCT_CORE_PERSISTENCE_TRANSITION_PLAN.md`
- `docs/architecture/product-catalogue/PRODUCT_DATA_MODEL.md`
- `docs/architecture/PRODUCT_CATALOGUE_ARCHITECTURE.md`
- `docs/MARKETPLACE_TAXONOMY_GOVERNANCE.md`
- `src/domain/marketplace/types.ts`
- `src/shared/products/productCore.types.ts`
- `database/migrations/20261127_001_product_attribute_engine_foundation.sql`
- `database/migrations/20261127_002_marketplace_independent_products.sql`
- `database/migrations/20261127_004_marketplace_orders.sql`
- `database/migrations/20261127_006_store_product_listings_foundation.sql` (deferred future seller-store capability; do not apply in this phase)
- `database/migrations/20261127_007_simatu_platform_services_foundation.sql`
- `supabase/migrations/20261126130000_create_platform_marketplace_categories.sql`
- `supabase/migrations/20261126150000_create_marketplace_subcategories.sql`
- `supabase/migrations/20261126160000_seed_marketplace_subcategories.sql`
- `supabase/migrations/20261128120000_align_store_products_to_shared_marketplace_taxonomy.sql`

## 16. Pharmaceuticals category and sale controls

Pharmaceuticals is a published marketplace taxonomy category, not a blanket authorization to sell medicines. Its subcategories and reusable attribute definitions are governed by `marketplace_attribute_rules`; product values should reference the shared `system` definitions where available. The product API resolves category-level rules together with matching subcategory overrides, rejects missing required values, and validates values against the shared definition's data type and allowed values.

Public discovery, administrative publication and checkout share a conservative sale-eligibility predicate. A Pharmaceuticals listing is eligible only when an administrator explicitly records `sale_eligibility=eligible`, `prescription_required=false`, and a `general_sale` or `cosmetic` regulatory classification. General-sale products must be `unscheduled` or `schedule_0`; cosmetics may instead use `not_applicable` for medicine schedule. Missing or unreviewed values fail closed. The Smoking Cessation subcategory remains blocked pending a dedicated legal, age and dispensing workflow. Medical-device drafts may be retained for admin review, but verified-only classification and registration values cannot be submitted until an evidence workflow exists, and `medical_device` classification is never sale-eligible under this policy. This is a platform safeguard, not a substitute for legal review or SAHPRA authorization.

The admin product form exposes the pharmacy classification fields and sends them as typed attribute values. Products remain hidden unless the server accepts the required category/subcategory attributes and the sale-eligibility predicate. Test fixtures remain explicitly marked and excluded from public discovery and checkout.

Pharmaceutical fixture migrations use unique sequence prefixes. The historical fixture SQL was moved unchanged to `20261208_005_pharmaceuticals_historical_test_fixtures.sql`; this is a repository filename correction only. It does not execute or modify any database migration state. Previously applied database history must be confirmed against the target environment before any replay.

## 12. Provider booking lifecycle and synthetic customer isolation

The service-booking persistence model is separate from marketplace product orders. A booking is owned by one provider storefront and one provider service, and its service/store composite foreign key prevents cross-provider references.

The first operational booking contract is:

- provider_service_bookings stores provider-scoped booking identity, service reference, customer contact snapshot, requested time interval, timezone, lifecycle status and quoted amount.
- Booking statuses are requested, confirmed, in_progress, completed, cancelled, declined and no_show.
- The initial administrative API permits only forward transitions: requested to confirmed/declined/cancelled; confirmed to in-progress/cancelled/no-show; in-progress to completed/cancelled.
- Provider administrators can read and update only bookings belonging to their assigned store_id. Platform administrators can inspect a provider's bookings when explicitly scoped to a store but cannot mutate provider booking state.
- Booking reads and updates include synthetic rows only when the existing Beta fixture visibility gate is active. Production and non-Beta environments exclude them.
- The initial API is an authenticated administration surface. Public booking creation, availability slot reservation, collision/capacity enforcement, customer notifications, service payment collection and refunds remain separate implementation stages and must not be implied by the existence of the booking table.

Synthetic customer identities must not be inserted into auth.users or customer_accounts. Those tables represent real authenticated identities and are intentionally not suitable for fabricated screen fixtures. marketplace_test_customers is a separate test-only directory whose email addresses are restricted to the reserved example.invalid domain, whose rows carry the fixed marketplace-payment-simulation batch, and which has no authentication capability.

The platform customer directory combines real authenticated customer accounts with synthetic test-customer rows only behind the Beta visibility gate. Synthetic records are marked in the API response and remain separate from real accounts. Provider booking customer snapshots are visible only to the provider that owns the booking.

The migration revokes direct table access from PUBLIC, anon and authenticated, enables RLS without adding public policies, and relies on the existing server-side administrator authentication and tenant-scoped APIs.



## Pharmaceutical category attribute catalogue

The first category-specific implementation uses the reusable attribute engine exclusively for the Pharmaceuticals category. It does not add pharmaceutical fields to the shared product table or hard-code them into product form components.

- System definitions describe typed values; category/subcategory rules determine applicability, requiredness, filtering, customer card/detail visibility and variant ownership.
- Shared pharmaceutical rules provide manufacturer, country of origin, route, intended use, warnings, storage, leaflet, product type and internal supplier/compliance/quality fields to the pharmaceutical admin editor.
- Admin-only supplier, invoice, cost, registration evidence, review and quality fields are assigned rules with both customer visibility flags disabled. They remain available to authenticated super-admin workflows only.
- Customer-facing fields marked `verifiedOnly` (including intended use, warnings, storage, route, concentration, age suitability and sterility) must not be published until the existing verification event workflow confirms the current value snapshot.
- Subcategory rules add only relevant discovery attributes: skin concerns/formulation/concentration for Skin Care & Dermatology; active-ingredient strength for selected medicine subcategories; sterility for eye/ear and wound-care products; age suitability for Baby & Children's Health.
- Package size remains a variant-defining attribute. Shared strength and product identity remain parent-product attributes unless a future category contract explicitly establishes otherwise.
- These definitions and rules are seeded by `20261211_006_pharmaceutical_attribute_catalogue.sql`. The migration is idempotent and is not automatically applied to hosted databases by code changes.
- Attribute values are product-specific facts, not medical advice. Do not invent ingredients, indications, regulatory status, registration numbers or safety claims to complete a product record.


## Marketplace-wide product intelligence contract

This contract applies to every product category. Category-specific attribute catalogues are the source of truth for which structured facts are collected; Pharmaceuticals is the first configured category, not a separate product engine.

### Customer decision standard

A published product must give a customer enough trustworthy information to understand the offer, assess suitability, compare available options and take a meaningful next step. The minimum information varies by category and must be expressed through category/subcategory rules rather than a universal hard-coded field list.

- Every product has a clear customer-facing name, category, subcategory, price, usable media and a substantive public description.
- The public description explains what the item is, its purpose, what is included, relevant use or compatibility context, key differentiators and material limitations. It must be based on captured, supportable facts.
- Structured attributes carry comparable facts such as material, dimensions, capacity, ingredients, compatibility, care, warranty or other category-relevant specifications. Only applicable facts are requested and displayed.
- A product with customer-selectable options remains one parent product. Each real purchasable option is a stable variant with its own SKU, price, active state and inventory association. Variant-defining attributes (for example size, pack quantity, colour, capacity or configuration) belong to the variant, not duplicated parent rows.
- The product detail experience presents the description, useful specifications, variant choices and selected-variant price together. It must not imply that a product has options, facts, stock or claims that are absent from the source data.
- Product enquiries and conversion actions should preserve the selected product and variant context so a lead identifies exactly what the customer is interested in.

### Attribute catalogue contract

Each category/subcategory catalogue must define field label, data type, applicability, requiredness, allowed values, validation, customer visibility, filter/card/detail usage, verification requirements and whether the field belongs to the parent or variant. Admin-only supplier, cost, compliance, evidence and review fields must remain outside public projections. Requiredness and publication readiness are category-specific; do not force pharmaceutical fields onto other categories.

### Publication readiness

Product completeness is evaluated against the selected category/subcategory contract. Missing required public facts or missing required variants must be surfaced to administrators before publication. Optional facts remain optional; the system must never fabricate a value to satisfy completeness. A draft can be incomplete while it is being prepared, but an incomplete draft must not be presented as a decision-ready published listing.

### Public projection security

The public API is the security boundary, not the detail-page component. Product and variant attribute projections must enforce active category rules, show_on_card / show_in_detail, public audience, and verified-only snapshot matching. Internal audience fields and placeholder workflow states (including not-assessed, not-reviewed, pending-review, unknown and unavailable values) are never customer data. Supplier costs, internal notes, evidence, reviewer identity and raw variant options/SKUs remain administrative.


Clarify platform marketplace ownership and independent store catalogue

## Owner Decision — Product and Service Ownership Boundaries

The marketplace product catalogue is exclusively for products owned and sold by Simatu. Participating stores do not own or administer those marketplace product records.

Simatu must also restore a separate store-owned product catalogue and storefront capability. A store owns its own product records, variants, pricing, stock, publication and fulfilment configuration. Store-owned products are sold by that store through its storefront. They are not inserted into the platform-owned marketplace catalogue as though Simatu were their owner.

Therefore:
- `marketplace_products` remains the platform-owned marketplace catalogue.
- Store-owned products require a separate store-scoped source catalogue and store-scoped APIs, authorisation, inventory and storefront experience.
- A store listing/adapter may reference a platform product only where the commercial model explicitly permits a store to offer that platform-owned product. Such an adapter does not transfer product ownership.
- Platform marketplace inventory and store-owned inventory remain distinct authorities.
- Orders, payments, refunds, fulfilment, fees and settlement must preserve the actual seller/owner for each line item.
- Store-owned product creation and administration must not be blocked merely because platform marketplace products are centrally managed.
- Provider services and bookings remain separate from both product catalogues.

This owner decision supersedes statements in this document that third-party/store-owned product selling is permanently out of scope. SIM-018 records the decision; SIM-019 and its dependent tasks define and implement the detailed data contracts and workflows. Existing data and legacy security restrictions must be preserved until a reviewed migration and server-side security design is approved.
