# Service Provider Capability and Discovery Architecture

**Status:** Implementation foundation  
**Scope:** Service-only marketplace discovery. This document does not authorise hosted migration execution, provider onboarding activation, or launch activation.

## 1. Core model

Simatu has one authenticated provider identity and any number of independently described service capabilities.

- `service_provider_profiles` represents the provider identity and its public/verification state.
- `provider_services` represents each service the provider is qualified and willing to offer.
- `provider_service_coverage` represents the geographic area in which one particular service can be delivered.
- `moodboard_categories` and `moodboard_subcategories` remain the platform-owned taxonomy. Provider service rows reference those records; providers do not create taxonomy categories.

A provider can therefore offer, for example, plumbing, tiling and bricklaying under one provider profile without being forced into one primary category.

## 2. Publication and eligibility

A provider service is discoverable only when all applicable conditions hold:

1. The provider profile is marked discoverable.
2. The provider has verified status.
3. The provider profile is accepting new enquiries.
4. The service is active and accepting new enquiries.
5. The referenced category and subcategory are active and published.
6. An on-site or provider-location service has at least one active coverage area. Remote services do not require a geographic coverage record.

The initial schema deliberately defaults provider profiles and services to non-discoverable/non-active states. Creating a row does not publish a provider. Verification and publication controls must remain server-authorised platform operations.

The `booking_enabled` service field is capability metadata only. This foundation does not implement booking, availability, deposits, payment, cancellation, or reservation lifecycle behaviour.

## 3. Provider self-service API

`/api/provider-account` requires a bearer token validated against Supabase Auth. The authenticated user ID is taken only from the validated Supabase response; request-supplied provider IDs are ignored.

- `GET` returns the caller's provider profile, service capabilities and coverage areas.
- `POST` creates a profile, service capability or coverage area.
- `PATCH` updates the caller's profile, service capability or coverage area.
- `DELETE?type=service&id=…` or `DELETE?type=coverage&id=…` removes only a resource owned by the caller.

Providers can edit their public profile fields, service descriptions, capability terms, service mode, enquiry preferences and coverage areas. They cannot set their own verification state, public discoverability, service activation or booking enablement. Those controls remain platform-owned. Provider service creation starts inactive and non-bookable.

## 4. Super Admin provider review

`/api/admin-provider-management` is restricted to the existing Super Admin authentication boundary.

- `GET` lists provider profiles, verification state, service capabilities and declared coverage areas for review.
- `PATCH` updates provider verification, discoverability and enquiry state, plus explicit per-service activation, enquiry and booking capability flags.
- A provider cannot self-verify, publish their profile, activate a service or enable booking through the provider self-service endpoint.
- A provider can only be made discoverable when their verification status is `verified`.
- Service enquiry and booking flags are constrained by service activation and provider verification/discoverability state.

The endpoint is an API foundation; a dedicated Super Admin review interface and auditable decision history remain outstanding.

## 5. Provider discovery API

`GET /api/provider-discovery`

Supported query parameters:

| Parameter | Meaning |
|---|---|
| `q` | Optional service/provider capability text, maximum 100 characters |
| `category` | Optional canonical category slug |
| `subcategory` | Optional canonical subcategory slug |
| `lat` and `lon` | Optional coordinate pair used for one request's coverage filtering |
| `limit` | Optional result limit, capped at 30 |

At least one of `q`, `category`, or `subcategory` is required. The API returns only public provider/service fields and service-area labels. It does not return provider coverage centre coordinates or customer coordinates.

The API uses parameterised SQL, validates slug and coordinate inputs, caps result count, and returns no-store responses. Provider exposure is not ranked by price. The current tie-breaker rotates deterministically by provider and day after relevance and (when supplied) distance.

## 6. Location and privacy

The Moodboard does not continuously track customer location. Location filtering is initiated only when the customer selects **Use my location**. The browser provides a one-shot position after its permission flow; coordinates are held in page state and sent only with the provider discovery request. They are not written to the database or included in provider-facing results.

If permission is denied or unavailable, discovery continues without customer-coordinate filtering. Provider coverage is modelled per service, not inferred from a provider's home address.

Future location work must preserve:
- explicit user permission and a clear manual alternative;
- no background or continuous tracking;
- no persistence of customer movement history;
- no disclosure of precise customer coordinates to providers;
- service-specific coverage, not provider-wide assumptions.

## 7. Current boundary and outstanding capabilities

The current foundation provides the provider identity/capability/coverage schema, authenticated provider self-service, public read policies, a contextual provider discovery endpoint, and Moodboard integration. It does not yet provide:

- provider self-service profile and service management;
- Super Admin provider review interface and auditable decision history;
- provider media and portfolio management;
- service availability, lead time, capacity, or booking eligibility evaluation;
- contextual search across richer intent/alias data stored in the database;
- geographic rollout controls and manual city/province matching;
- provider contact, messaging, booking, reservation, deposit, or payment workflows;
- automated fairness monitoring and exposure analytics.

Those capabilities must be added through explicit server-authorised contracts. They must not be approximated with client-side trust or by exposing provider/customer private data through the public discovery API.

## 8. Operational note

The SQL migration is version-controlled but must be applied and verified through the approved database migration process before the API can return provider results. No hosted database change is performed by committing a migration file.
