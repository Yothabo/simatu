> **Current documentation authority (31 December 2026):** The current product scope is service-provider-only. Canonical sources: `docs/DOCUMENTATION_STATUS.md`, `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`, `docs/product/SERVICE_BOOKING_LIFECYCLE.md` and `docs/finance/COMMISSION_AND_PROVIDER_WALLET_POLICY.md` (approval draft only). Mark retail/store/catalogue/inventory/checkout/order provisions historical and remove them from active implementation dependencies. Preserve general governance, consent, privacy and lifecycle controls where applicable. Do not claim proposed features are implemented without evidence.

---

# Client and Provider Data Capture and Consent Standards

**Document ID:** DOC-IMP-CC-001  
**Version:** 2.0 (draft for approval)  
**Status:** Draft — service-marketplace alignment  
**Owner:** Information Officer / Product governance  
**Approving authority:** Platform owner, following privacy/legal review  
**Jurisdictional baseline:** South Africa (POPIA)  
**Review:** Before each new collection flow and at least annually

## 1. Purpose and scope

This standard defines how Simatu should design future collection and use of personal information about clients and independent service providers.

The approved product direction is a service-provider-only marketplace. These standards replace assumptions about store accounts, product purchases, orders, inventory, delivery and store-level customer databases.

This is a design standard, not an authorisation to build client/provider accounts, profile screens, enquiries, messaging, bookings, reservations, availability, deposits, payments, notifications or marketing features. Each future collection flow requires a documented purpose, lawful basis, privacy notice, data minimisation assessment, security review and approval.

## 2. Governing requirements

All collection must comply with POPIA and other applicable law. The design must:
- identify the responsible party for the processing activity;
- document the purpose and applicable lawful basis;
- collect only adequate, relevant and non-excessive information;
- provide a clear notice at or before collection;
- restrict access and protect information;
- maintain accuracy and appropriate retention/deletion;
- respect data-subject rights; and
- assess operator, recipient and cross-border arrangements.

Consent is not the default legal basis for every processing activity. Where consent is relied on, it must be voluntary, specific, informed, demonstrable and withdrawable. A service contract, legal obligation or another lawful basis may be relevant depending on the actual facts. Legal review must determine the correct basis; interface wording cannot manufacture a lawful basis.

## 3. Collection design gate

Before adding a field or collection step, document:
1. the exact purpose and user benefit;
2. whether the information is personal or special personal information;
3. whether the purpose can be achieved with less information;
4. whether collection is required or optional;
5. the responsible party/operator roles;
6. the lawful basis and any required authorisation/consent;
7. the notice shown at collection;
8. who can access and receive the information;
9. storage location, security and cross-border implications;
10. retention trigger, period and deletion method;
11. data-subject rights and support route; and
12. risks to clients, providers and vulnerable people.

Reject fields collected only because they may be useful later. Avoid making optional information a condition of access to unrelated functionality.

## 4. Client information — purpose-limited categories

Future client data collection may include the following only where necessary for a defined service or legal purpose:

| Category | Examples | Design rule |
|---|---|---|
| Contact and identity | Name, chosen contact method, limited identity details | Collect only what is needed to respond, authenticate or contract |
| Service context | Requested category, service description, relevant location type, remote/on-site preference | Do not collect a full home address before it is necessary |
| Scheduling | Availability windows or agreed appointment details | Collect only when a scheduling capability is separately approved |
| Service-specific details | Measurements, access requirements, relevant constraints | Avoid sensitive details unless necessary and lawfully justified |
| Safety/access | Information needed to perform a service safely | Restrict access; never collect broad health or vulnerability data by default |
| Complaint/support | Description, reference, relevant evidence and safe contact route | Separate from marketing and apply case-specific retention |
| Preferences | Language or accessibility preference | Optional unless genuinely required for an accommodation |

Do not assume every client needs a permanent account. A one-time service request may be possible with a lower-data collection method; product design must assess this before choosing an identity model.

## 5. Provider information — purpose-limited categories

Future provider collection may include:
- individual name and contact details;
- business/legal-entity details where relevant;
- service categories, descriptions, scope and service area;
- pricing or estimate basis and material additional charges;
- qualifications, licences, registration or permits required for the selected category;
- insurance evidence where legally required or proportionate;
- payment details only if a separately approved lawful payment flow requires them;
- policy attestations and records of provider consent/acknowledgement where appropriate; and
- complaint, safety or enforcement information where necessary and lawfully handled.

Do not collect identity documents, criminal-history data, biometric data, health data or other special personal information by default. A proposed check requires a documented purpose, necessity, lawful authority/basis, proportionality, safeguards, restricted access, retention and deletion plan, plus legal review. A provider's consent alone does not automatically make otherwise unlawful or excessive processing permissible.

## 6. Special personal information and children

Special personal information and information about children receive heightened protection under POPIA. Do not design their collection into a generic profile or enquiry form.

Where a service category genuinely requires such information:
- identify the specific statutory condition or authorisation;
- assess whether the purpose can be met without collection;
- determine who may lawfully consent or act;
- restrict collection, access, disclosure and retention;
- assess safeguarding and mandatory reporting duties; and
- obtain specialist legal/privacy approval before launch.

Do not infer a person's health status, disability, religion, race, criminal history or other sensitive characteristic from service choices or behavioural data.

## 7. Privacy notice at collection

At or before collection, provide a concise notice with a link to fuller details. It should explain:
- the responsible party's identity and contact route;
- the information requested and whether each field is required;
- the specific purpose and lawful basis/justification;
- consequences of not providing required information;
- recipients, providers and relevant operator arrangements;
- any cross-border processing where applicable;
- retention principles;
- data-subject rights and how to exercise them; and
- how to complain to the Information Regulator.

Notices must be readable, accessible and appropriate to the collection context. Do not hide material processing details in an unrelated terms page.

## 8. Consent records and withdrawal

Where consent is the appropriate basis, record enough to demonstrate:
- the identity or account context of the person consenting;
- the specific purpose and channel;
- the notice and consent wording/version shown;
- the affirmative action and timestamp;
- the collection source and relevant context; and
- withdrawal or change history.

Consent must not be bundled across unrelated purposes. Do not use pre-ticked boxes, forced consent for unrelated processing, deceptive wording or obstructive withdrawal. Withdrawal does not retrospectively invalidate processing that was lawful before withdrawal, but future processing relying on that consent must stop unless another lawful basis applies and is properly assessed.

Do not treat acceptance of service terms, an enquiry, provider/client contact or a completed service as blanket consent to marketing.

## 9. Service communications and direct marketing

Service communications are messages necessary to respond to a request, arrange or perform an agreed service, handle a complaint or meet a legal duty. Direct marketing promotes products, services or commercial offers.

The future design must:
- separate service communications from marketing preferences;
- record the legal basis for each marketing channel;
- apply POPIA section 69 to unsolicited electronic direct marketing;
- use consent where required and rely on the existing-customer exception only where every statutory condition is met;
- identify the sender and provide a practical opt-out;
- honour suppression promptly and retain only the minimum suppression record needed to prevent re-contact; and
- avoid reusing a service enquiry, phone number or conversation for marketing by default.

The current statutory and regulator interpretation must be checked before launch. Do not assume a WhatsApp, SMS, email or telephone channel is exempt.

## 10. Location and sensitive context

Location information can create physical safety risks. Collect the least precise location that serves the current purpose. A broad service area or suburb may be sufficient for discovery; a full residential address should not be collected or disclosed until a separately approved service arrangement requires it.

Do not expose a client's private address to providers before it is necessary and authorised. Do not expose provider home addresses or personal contact details publicly by default. Apply access, retention and sharing controls to location and access instructions.

## 11. Accuracy, correction and identity matching

Allow people to correct inaccurate information through an authenticated, proportionate process. Do not merge client or provider records based solely on similar names, phone numbers or approximate matches. Resolve identity conflicts with minimum additional data and human review where risk warrants it.

Credential and licence records must record source, date, scope, expiry and verification limitations. Expired or unverified evidence must not continue to display as current.

## 12. Access, sharing and operator controls

Access must be limited to people who need the information for the documented purpose. Providers must not browse other providers' or clients' records. Clients must not access other clients' information. Platform support access must be assigned, time-bounded where possible and auditable.

Before sharing information with a third party, document the purpose, legal role, minimum fields, contract, security controls, sub-processors, location, retention, deletion and incident notification duties. A provider is not automatically an operator of Simatu, and an infrastructure vendor is not a marketplace service provider.

## 13. Retention and deletion

Each collection flow must specify the event that starts retention, the approved period and the deletion/anonymisation method. Retention must be based on applicable law, contract, legitimate operational need and limitation periods. Do not set one universal retention period.

When the purpose ends, delete or anonymise information unless a lawful retention requirement or documented legal hold applies. Where backups cannot be edited immediately, isolate the information, prevent ordinary use and apply a defined expiry process. Keep only the minimum audit evidence necessary to demonstrate compliance.

## 14. Security and incident handling

Use appropriate authentication, least privilege, encryption, secure transmission, secret management, access logging, backup protection and secure disposal. Do not place identity documents, passwords, access tokens, payment credentials or unnecessary sensitive information in ordinary logs, analytics events or unrestricted support messages.

Operators must notify the responsible party immediately when there are reasonable grounds to believe personal information has been accessed or acquired by an unauthorised person. The responsible party must meet POPIA section 22 duties as soon as reasonably possible after discovery. The Information Regulator states all security compromises must be reported regardless of perceived risk. Incident response must not wait for a completed forensic investigation before the responsible party assesses notification duties.

## 15. Data subject rights and complaints

Provide a clear channel for access, correction, deletion where legally permissible, objection, consent withdrawal and privacy complaints. Authenticate requests proportionately, record the request and response, and escalate to the Information Officer. Do not require consent withdrawal through the same channel used to give consent if that creates unnecessary friction.

## 16. Analytics, profiling and automated decisions

Do not introduce behavioural profiling, sensitive inference, automated eligibility decisions or ranking based on personal information without a documented purpose, lawful basis, transparency, necessity and risk assessment. Any material automated decision affecting a person must receive specific legal and fairness review. Analytics should use aggregated or de-identified data where feasible and must not be treated as anonymous if re-identification remains reasonably possible.

## 17. South African legal references

This is a working reference, not a legal opinion. Confirm current consolidated text and applicability before launch.

- **POPIA 4 of 2013:** conditions for lawful processing; sections 19–22 security safeguards and operator/compromise duties; section 26 onwards special personal information; section 34 onwards children's information; section 69 direct marketing; section 72 cross-border transfers.
- **Consumer Protection Act 68 of 2008:** applicable transparency, fair-term, intermediary disclosure and service obligations depend on the transaction and statutory definitions.
- **ECTA 25 of 2002:** electronic records, communications and conditional intermediary provisions may be relevant to future digital processes.

Primary references:
- POPIA: https://www.justice.gov.za/legislation/acts/2013-004.pdf
- Information Regulator: https://inforegulator.org.za/popia/
- Security compromise fact sheet: https://inforegulator.org.za/2025/08/19/fact-sheet-handling-of-security-compromises/
- CPA: https://www.gov.za/documents/consumer-protection-act
- ECTA: https://www.dcdt.gov.za/sites/default/files/legislation/Electronic%20Communications_and_Transactions_Act_No._25_of_2002.pdf

## 18. Approval and review

This standard remains a draft pending approval by the platform owner and review by the Information Officer and South African legal/privacy advisers. It must be reviewed before every new high-risk collection flow, new category involving regulated or vulnerable-person services, new marketing channel, new third-party recipient or cross-border transfer.
