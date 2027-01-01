# Client Discovery, Trust, Privacy and Negotiation Model

**Document ID:** SIM-PROD-003 | **Version:** 0.1 | **Status:** Product and architecture decision baseline; pending owner approval  
**Owner:** Product owner (unassigned) | **Effective date:** Pending approval | **Reviewed:** 1 January 2027

## 1. Purpose

This document records the current product direction for Simatu's client discovery, provider matching, guest access, two-sided reputation, privacy boundaries and assisted negotiation. It exists to align the product before implementation. It does not claim that these capabilities are implemented, and it does not authorise hosted database changes, deployment, payment activation or production release.

## 2. Product principle

Simatu must solve the practical work of finding, evaluating, engaging and booking a suitable service provider. It must not become another generic AI chat application or a passive directory of provider profiles.

The platform should reduce the effort and uncertainty involved in finding a suitable provider while creating relevant earning opportunities for providers. It must protect both parties and minimise the personal information Simatu collects, retains and discloses.

Core principles:

1. Discover freely; register when a client is ready to submit an enquiry or transact.
2. Match on service suitability, availability, location, coverage, preferences and trust—not distance or price alone.
3. Treat distance as a ranking and disclosure factor, not an automatic exclusion, provided the provider can reasonably serve the job and is willing to travel.
4. Give clients control over which providers receive their request.
5. Give providers control over the services, areas, capacity and job opportunities they accept.
6. Make reputation two-sided and based on genuine completed engagements.
7. Collect the minimum information needed for a defined purpose and disclose it only when necessary and authorised.
8. Use conversational interaction where practical; avoid forcing clients through unnecessary forms.
9. Keep provider and client assistants separate. They may support their respective users, but must not autonomously negotiate with each other.

## 3. Client entry and guest experience

Guests should be able to experience the substantive discovery value before creating an account. Guest access should include:

- Browse the Moodboard and service taxonomy.
- Use Smart Chat for service discovery and matching.
- Describe a service need and clarify requirements.
- View matching providers and their public service information.
- Compare distance, service capability, availability indicators, indicative pricing where available, and verified reviews.
- Prepare a private or multi-provider enquiry without sending it.

Account creation is required before an enquiry is delivered to providers, before a provider conversation begins, and before a booking or other binding transaction is created. The conversion prompt should appear at the point of intent, not at the beginning of discovery.

Initial registration should be deliberately small. Email control is verified through an email link or code. The client supplies a name through a natural, conversational prompt; the platform must not infer or treat the local part of an email address as a verified name. A public display name may be used where appropriate. Email verification proves control of the address, not a person's legal identity.

Do not require identity documents from every client by default. Additional verification may be required proportionately for higher-risk services, payments, deposits, safety-sensitive situations or abuse prevention, following a separately approved risk policy. Phone verification may be introduced where it materially reduces risk or supports service delivery.

The registration experience should progressively collect information when a clear purpose arises. It should not become a long profile form. Initial email and name capture may use minimal controls where necessary, while the product direction is conversational collection and confirmation rather than form-heavy onboarding.

## 4. Smart Chat and universal composer

### 4.1 Smart Chat

Smart Chat is a specialised service-discovery and provider-matching interface, not a general-purpose conversational assistant. Its job is to understand what service the client needs, obtain missing requirements, search the authoritative provider system, filter and compare suitable providers, and present useful matches.

Smart Chat may:
- Interpret natural-language service requests and identify service type, problem, scope, location, appointment mode, date/time and budget.
- Ask focused follow-up questions only where answers materially improve matching or quoting.
- Apply client preferences and mandatory requirements.
- Search provider service capabilities, coverage, availability, capacity and account standing.
- Consider distance, indicative price, reviews and relevant experience in match presentation.
- Explain why providers match and clearly identify limitations or unverified information.
- Let the client choose one provider or invite multiple suitable providers to quote.

Smart Chat must not imply that an availability match is a confirmed appointment, that an indicative estimate is a provider quotation, or that a provider has accepted a job before they do so.

### 4.2 Universal composer

The universal composer is the general command and communication entry point across Simatu. It interprets client intent and routes work to the appropriate capability, such as service discovery, Smart Chat, Calendar, Provider Chats or Saved Services. It is not simply a shortcut that opens Smart Chat.

Smart Chat remains the specialised discovery workflow. Provider Chats remain the channel for client-provider communication. Calendar remains the source for appointments, bookings and scheduling information.

## 5. Provider matching and fair opportunity

Matching must separate hard eligibility requirements from preferences and ranking signals.

Hard eligibility may include:
- Provider offers the required service and has the relevant capability.
- Provider is permitted and able to serve the service location.
- Required appointment mode is supported.
- Provider is active and eligible to receive requests.
- Material mandatory timing, capacity, safety or legal constraints are satisfied.

Preferences and ranking signals may include:
- Client's preferred area or radius.
- Actual distance and practical travel implications.
- Provider's stated service coverage and willingness to travel.
- Availability and capacity.
- Service specialisation and relevant experience.
- Indicative price or submitted quotation.
- Verified review history and review count.
- Client-stated preferences.

Distance is not a universal hard cutoff. A provider outside the client's preferred radius may still be shown when the provider can reasonably travel to the job and the match offers meaningful value. Clearly disclose that the provider is outside the preferred area, show the distance or a suitable distance band, and disclose known travel charges or uncertainty. Never imply that distance alone proves travel cost or service feasibility.

The system must not send a request to an impractical or out-of-coverage location merely to claim geographic fairness. Fair opportunity means giving all eligible and willing providers a reasonable chance, including providers farther away, while respecting client requirements and provider-defined coverage.

Where there are many eligible providers, use transparent, auditable exposure controls or rotation to avoid permanently favouring the same providers. Avoid opaque ranking that silently excludes newer providers. New providers with limited reviews must not be treated as poor performers solely because they have little history.

## 6. Client-controlled request distribution

After reviewing matches, the client chooses how to proceed:

1. **Individual enquiry:** send the request to a provider the client selected.
2. **Multiple-provider invitation:** invite a selected set of suitable providers to respond with availability, questions or quotations.

The client should see the approximate location, distance, coverage context and any outside-preference warning before choosing recipients. Only providers selected or invited by the client receive the request. Simatu must not automatically broadcast a client's detailed request to every provider in a broad radius.

Providers may accept an invitation to respond, decline, ask a relevant clarification or submit an offer. An invitation is not an obligation to accept the work. Declining a request must not by itself reduce provider ranking or reputation.

Clients compare responses and choose whom to engage. A provider response or quotation is not a confirmed booking.

## 7. Provider opportunity and provider-side assistance

Providers should control their service capabilities, operating areas, travel preferences, appointment modes, availability, capacity and other legitimate job preferences. Job notifications should be relevant to those settings.

Provider-side intelligence may help a provider understand a request, identify missing information, prepare a quotation, manage availability and organise workload. It acts for the provider and does not communicate autonomously with a client's assistant to negotiate an agreement.

## 8. Offers and bounded negotiation assistance

Providers remain the source of their own quotations, prices, scope, timing and conditions. Simatu may help a client understand an offer, prepare a question or counteroffer, compare terms and communicate a client-authorised position.

A client may specify:
- Target or preferred budget.
- Maximum authorised amount, if willing to set one.
- Required scope and non-negotiable conditions.
- Whether the assistant may send a defined counteroffer without further approval.

Any client-side assistant action must stay within explicit authority. It must not accept an offer, increase the authorised maximum, change scope, disclose additional personal information or make a binding commitment without the client's required approval. If an offer exceeds the client's authority or materially changes scope, timing or conditions, return it to the client for a decision.

Provider and client assistants must not autonomously negotiate with each other. The provider's offer is a provider-authored position; the client's assistant can help the client understand and respond to it. The human parties remain the principals to the agreement.

The system must distinguish an indicative estimate, provider quotation, counteroffer, accepted offer and confirmed booking. A booking becomes confirmed only under the authoritative booking lifecycle and its confirmation conditions.

## 9. Two-sided reputation and reviews

Both clients and providers may review the other party after a genuine completed service engagement. Reviews are part of the platform's trust infrastructure, not decorative profile content.

Core rules:
- A star rating cannot be submitted without written feedback explaining the experience.
- A one-star rating requires a reason just as a five-star rating does.
- Reviews must be linked to a genuine Simatu service engagement and must not be fabricated or purchased.
- Both parties submit independently. Neither sees the other's unpublished review before submitting their own.
- Publish submitted reviews when both have submitted or the approved review window has expired.
- Display the calculated average and the number of eligible reviews together.
- Calculate averages from the underlying eligible review records; do not manually assign or fabricate ratings.
- Preserve legitimate negative feedback. Provide reporting, moderation and response processes for abuse, threats, personal data exposure, fabricated claims and policy violations.
- Providers and clients may respond to reviews under consistent rules.
- A cancellation or uncompleted enquiry does not automatically qualify for a service-quality review. The review eligibility policy must define exceptional cases separately.

A review is an account of a participant's experience, not automatic proof of every allegation. Serious allegations require a fair reporting and investigation process. Moderation must not be used to suppress legitimate criticism or enable retaliation.

Profiles should show review count and useful context. A high average from one review is not equivalent to a similar average from many reviews. New participants should be identified as having limited review history, not assigned a fabricated or punitive score.

## 10. Identity, privacy and data minimisation

Keep these information classes separate:

1. **Account identity and authentication:** information needed to create, secure and recover an account.
2. **Public profile identity:** display name and intentionally public provider/client profile details.
3. **Approximate discovery location:** coarse location used to find relevant providers.
4. **Exact service location:** address or precise coordinates needed to perform a particular service.
5. **Service and communication data:** request details, messages, quotations, booking records and evidence required for the service lifecycle.

An email address is a contact and authentication identifier, not proof of legal identity. A name typed by a user is a claimed account/display name unless separately verified. Do not infer a person's name from an email username.

Use approximate location for discovery wherever possible. Do not expose a client's exact residential address to every matching provider or to providers who were not selected. Share the exact service address only with the selected provider when it is necessary for the agreed service and the client has authorised disclosure. A salon visit may need no client home address; a house call may require the service address. Apply the same privacy principle to provider residential addresses.

Do not collect or retain precise location history unless a defined feature requires it. Prefer one-off service-location handling over continuous tracking. Restrict exact address access to authorised participants and backend service processes. Avoid placing addresses, credentials or unnecessary personal details in logs, analytics, notifications or public URLs.

Define purpose, access, retention, deletion/anonymisation, correction and breach-response controls before production collection. Apply applicable South African privacy requirements, including POPIA, with legal review where required. Data minimisation reduces exposure but does not remove the need for strong access control, encryption in transit and at rest, secure secrets, auditability, backups and incident response.

## 11. Guest and account capability boundary

Guests can discover and compare without an account. They cannot send provider invitations, start provider conversations, create binding bookings, submit reviews or use account-specific calendar and saved-service persistence until they create an account and complete the required verification.

A guest's prepared request should not be silently transmitted during registration. Show the request summary and obtain an explicit action to submit it after account creation. Avoid collecting exact service addresses during early discovery unless the guest is ready to progress and the address is necessary.

## 12. Non-functional and abuse protections

Implementation must consider:
- Rate limits and bot/abuse controls for guest discovery, registration and enquiry submission.
- Email verification and account recovery protections.
- Account enumeration resistance.
- Backend authorisation and participant-scoped access to requests, offers, messages, reviews and addresses.
- Provider notification deduplication and controls against invitation spam.
- Audit records for material consent, offer, acceptance, address disclosure, review and moderation events.
- Safe handling of attachments and service photos.
- Review manipulation, collusion, retaliation and repeated account abuse.
- Secure handling of location and personal information in caches and analytics.
- Clear distinction between provider availability, provider interest, offer submission and booking confirmation.

## 13. Decisions that remain open

The following require detailed design and explicit approval before implementation:
- Exact guest session limits and abuse thresholds.
- Email authentication method and account recovery details.
- When phone or stronger identity verification is proportionate.
- Display-name policy and when legal identity is required.
- Matching score, fairness rotation and explanation model.
- Distance presentation and provider travel-cost disclosure.
- Invitation limits, expiry and provider response windows.
- Exact review window, moderation workflow and appeal process.
- Review dimensions and whether an overall written review is sufficient for the first release.
- Exact client-authorised negotiation actions and approval thresholds.
- Address storage, disclosure timing, retention and deletion mechanics.
- Applicable legal review and operational incident-response requirements.

## 14. Implementation sequence

1. Reconcile canonical product, discovery, identity, security and service lifecycle documents.
2. Inspect current code, schema and migrations before proposing data structures or API contracts.
3. Design guest discovery and progressive account creation without introducing a long registration form.
4. Design authoritative provider matching, fair exposure and client-controlled invitation flow.
5. Design offer and bounded negotiation state transitions.
6. Design two-sided verified reviews, moderation and reputation calculations.
7. Design privacy boundaries, exact-location disclosure and retention controls.
8. Implement in dependency order with tests and evidence. Do not perform hosted database changes, deploy, merge to beta or release to production without separate explicit authorisation.

## 15. Related documents

- `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`
- `docs/product/SERVICE_BOOKING_LIFECYCLE.md`
- `docs/identity-access/IDENTITY_AND_ACCESS.md`
- `docs/implementation/SEARCH_AND_DISCOVERY_STANDARDS.md`
- `docs/architecture/SECURITY_ARCHITECTURE.md`
- `docs/governance/PLATFORM_DISPUTE_COMPLAINT_AND_APPEAL_RESOLUTION_POLICY.md`
- `docs/DOCUMENTATION_STATUS.md`
