# Provider workspace

The provider workspace is the service-delivery side of Simatu. It is a distinct participant experience, not an extension of the client Moodboard and not an admin console.

## Intended ownership

```text
provider/
├── account/          # provider identity, profile and onboarding
├── services/         # service capabilities, descriptions and pricing
├── coverage/         # service locations, travel willingness and coverage
├── availability/     # schedules, exceptions, capacity and appointment modes
├── enquiries/        # incoming client-selected invitations and request details
├── offers/           # provider-authored quotations, conditions and responses
├── conversations/    # participant-scoped client communications
├── bookings/         # accepted offers and provider booking operations
├── portfolio/        # provider-owned service media
└── index.ts          # public provider application entrypoint
```

These are ownership boundaries for future implementation, not claims that these screens or workflows already exist.

## Authority

- Providers own their public profile content, service descriptions, provider-authored prices, service coverage, availability and responses to client enquiries.
- Providers cannot verify themselves, publish their own profile, activate restricted services or override platform eligibility.
- Provider writes must be scoped to the authenticated provider identity on the server. Request-supplied provider IDs are never trusted.
- Provider and client exact addresses, private messages and account details are not part of public discovery data.
- Provider offers are not confirmed bookings. A booking is created only through the authoritative service lifecycle after the required client acceptance and server checks.
- Clients pay providers directly; this workspace must not introduce client checkout or platform custody of service payments.

## Current status

The provider catalogue migration is authored but has not been applied to a hosted database. The guest discovery read APIs are implemented but do not constitute a provider portal or provider self-service API. Provider account self-service, service management, availability management, enquiries, offers, communications and bookings remain to be implemented.

No provider route is registered in the app until an authenticated provider workspace and its route-level access boundary are implemented and tested.
