# SIM-056 — Service Marketplace Trust, Safety, Privacy and Operating Policy Plan

**Task:** SIM-056  
**Stage:** PLAN  
**Branch:** `codex/simatu-work`  
**Product boundary:** Service-provider-only marketplace. Moodboard taxonomy and platform Super Admin remain the only implemented capabilities until separately approved product designs are completed.

## 1. Objective

Establish one coherent South African service-marketplace operating standard before designing or implementing client/provider accounts, communications, enquiries, bookings, reservations, deposits, payments, reviews or provider-facing/client-facing screens.

The policy must protect clients and independent providers without implying that Simatu has verified more than it actually has, guaranteeing service outcomes, or making legal conclusions that require professional advice.

## 2. Documents to create or update

1. Create `docs/policies/SIMATU_SERVICE_MARKETPLACE_TRUST_SAFETY_PRIVACY_AND_OPERATING_POLICY.md` as the authoritative product policy.
2. Update `docs/governance/PLATFORM_DATA_GOVERNANCE_AND_INFORMATION_LIFECYCLE_POLICY.md` to remove store/product/customer-order assumptions and align it with platform, client and independent service-provider data.
3. Update `docs/governance/PLATFORM_DISPUTE_COMPLAINT_AND_APPEAL_RESOLUTION_POLICY.md` to focus on client/provider service complaints, safety incidents, service-quality disputes, evidence, impartiality, appeals and external remedies.
4. Update `docs/implementation/CUSTOMER_DATA_CAPTURE_AND_CONSENT_STANDARDS.md` to cover clients and providers, purpose-specific data capture, notices, consent records and the separation of service messages from marketing.
5. Add a concise legal and launch decision register within the new policy. Do not rewrite the infrastructure-vendor policy as a marketplace-provider policy: hosting, email, authentication and other platform vendors remain a distinct relationship.

Do not create implementation-specific screen, API, table or message-channel specifications in this task.

## 3. Policy structure

### 3.1 Marketplace role and relationship clarity
- Describe Simatu as a discovery and intermediation platform connecting clients with independent providers.
- Make clear that the provider is responsible for the service they agree to supply, their qualifications, their performance and their business obligations, subject to law and the actual contract.
- Do not declare that Simatu is never a supplier, agent, intermediary, joint supplier or responsible party. Actual legal character depends on the operating facts, representations, control, payment flow and agreements and must be reviewed by South African counsel.
- Before a client commits, disclose the provider's identity and capacity, who will contract with whom, who performs the service, who receives payment and where complaints should be directed.

### 3.2 Provider eligibility and verification
- Establish a risk-tiered provider admission model: baseline identity/contact checks for every provider; business/legal-entity checks where relevant; category-specific licences, professional registration, permits, insurance or competency evidence where required by law or justified by risk.
- Verify evidence against the appropriate issuing authority where a reliable verification route exists; record what was checked, by whom, when, source and expiry/recheck date.
- A verification label must state its exact scope and date. Never use generic “fully vetted”, “safe”, “approved professional” or criminal-background-check claims unless the defined checks were actually completed and legally authorised.
- Do not collect identity documents, criminal-history data, biometric data or other high-risk information by default. Establish necessity, lawful basis, access, retention and deletion before any such collection or screening.
- Providers must attest to accurate profiles, authority to offer the service, truthful qualifications, safe conduct, lawful business operation and prompt updates to expired credentials.
- Restrict high-risk or regulated categories until a category-specific legal and operational checklist is approved.

### 3.3 Client information and informed choice
Before commitment, provide clear, plain-language information about:
- Provider identity and the provider's independent status.
- Service description, scope, deliverables, exclusions and assumptions.
- Whether the service is at a provider premises, client premises, mobile or remote.
- Price, estimate basis, rate units, minimum charges, call-out/travel/material charges, tax treatment where applicable and how variations are authorised.
- Availability and expected duration, without promising availability that has not been confirmed.
- Any qualifications, licence status or limitations material to the service.
- Cancellation, rescheduling, no-show, deposit and refund terms that have been legally reviewed and are displayed before agreement.
- How to report a safety concern, service failure, privacy issue or complaint.

No hidden fees, misleading scarcity, fabricated reviews, undisclosed paid placement or unsupported trust claims. Client choice must remain free from coercion and discriminatory exclusion.

### 3.4 Safety and safeguarding
- Prohibit harassment, threats, violence, exploitation, discrimination, sexual misconduct, fraud, impersonation, unsafe work, coercion and retaliation.
- Provide risk-based safety controls for services at homes, workplaces and other private premises: identity disclosure, agreed scope and price, appointment details, a way to report an incident, and proportionate check-in/escalation procedures where later designed.
- Do not publish a blanket guarantee that a provider or client is safe. Verification reduces defined risks; it cannot eliminate them.
- Establish immediate escalation for credible imminent danger, threats, suspected abuse, serious injury, unsafe premises or suspected criminal conduct. Encourage affected persons to contact emergency services or law enforcement where appropriate; Simatu is not an emergency response service.
- Define restrictions for services involving children, older persons, people with disabilities or other vulnerable clients only after category-specific legal/safeguarding review. Do not infer consent or authority from a companion or family member.
- Define prohibited content and services, takedown, evidence preservation, account restriction, appeal and reinstatement controls.

### 3.5 Complaints, disputes and appeals
- Accept complaints from clients and providers through an accessible channel, including where the complainant is not an account holder.
- Triage urgent safety, fraud, privacy and security incidents separately from ordinary quality, price, attendance and conduct disputes.
- Acknowledge with a reference and next-update expectation; avoid arbitrary guaranteed resolution times before operational capacity exists.
- Preserve relevant messages, agreed scope/price, timestamps, submitted evidence and decisions with access restrictions and retention rules.
- Give each affected party a fair opportunity to respond, except where temporary protective action is necessary to prevent harm or evidence destruction.
- Separate investigation from final review where proportionate; record reasons, conflicts of interest, actions, appeal route and any restriction imposed.
- Do not represent internal platform review as a substitute for statutory consumer remedies, police reports, courts, regulators, professional bodies or an applicable ombud/ADR process.
- Prohibit retaliation against good-faith complainants and witnesses.

### 3.6 Privacy and information governance
- Identify the purpose and responsible party/operator roles for each processing activity; do not assume Simatu and every provider have the same POPIA role for all data.
- Collect the minimum information needed for a defined request or service. Distinguish required service information from optional profile and marketing information.
- Provide privacy notices at or before collection, explain recipients and disclosures, and document the applicable lawful basis.
- Separate transactional/service communications from marketing. Do not repurpose an enquiry, phone number or booking conversation for marketing by default.
- Apply POPIA section 69 rules to unsolicited electronic direct marketing; maintain valid consent or a narrowly applicable existing-customer exception, with an easy opt-out and suppression handling.
- Define role-based access, confidentiality, encryption, secure sharing, access logs, retention, deletion, legal holds, data-subject request handling, operator contracts, sub-processors and cross-border transfer assessments.
- Never place identity documents, access tokens, payment credentials or sensitive personal details in ordinary logs or unrestricted support conversations.
- Require providers and platform operators to report suspected compromises immediately to the party controlling the relevant information so statutory duties can be met.

### 3.7 Payments, deposits and cancellation — policy boundaries only
- The provider/client commercial agreement and the party receiving client money must be explicit.
- A provider may request an advance deposit only where lawful, reasonable, proportionate and clearly disclosed before commitment.
- Cancellation charges must be assessed in the actual circumstances and must not be an automatic forfeiture. The policy must reflect applicable consumer rights, including statutory exceptions such as death or hospitalisation.
- Do not set universal deposit percentages, cancellation windows, refund periods, payment custody, escrow, wallet, payout or chargeback mechanics in this task.
- No platform collection, custody or disbursement of client money is authorised by this policy. Any future platform-handled payment/deposit flow requires a separate legal, financial, operational and technical decision.

### 3.8 Communications principles
- Future communications must be attributable to the correct client/provider identities, associated with a specific service enquiry or agreed service, and accessible only to participants and authorised support roles.
- Preserve a record of material scope, price, schedule, variation, cancellation and safety decisions.
- Avoid exposing personal phone numbers, home addresses or sensitive details before necessary and authorised.
- Provide reporting/blocking/escalation controls and an accessible way to continue service-critical communication if a channel fails.
- This is a policy boundary only; no chat, email, SMS, WhatsApp, notification or contact-sharing channel is selected here.

## 4. South African legal baseline and source register

The policy must cite the legislation and regulator guidance below, while stating that counsel must confirm the current consolidated text, amendments, applicability and contractual allocation before launch.

- **POPIA, Act 4 of 2013:** lawful processing conditions, responsible party/operator duties, security safeguards (s 19), operator confidentiality and notification to the responsible party (ss 20–21), security compromise notification (s 22), and unsolicited electronic direct marketing (s 69). Information Regulator guidance states that section 22 reporting is mandatory for all security compromises and should occur as soon as reasonably possible; do not wait for a completed investigation.
- **Consumer Protection Act 68 of 2008:** cancellation of advance bookings/reservations and reasonable deposits/cancellation charges (s 17); plain-language and price disclosures (ss 22–23); written transaction records and intermediary disclosures (ss 26–27); identification of persons performing services at consumer premises (s 28); misleading marketing (s 29); fair terms and prominent notices (ss 48–49); quality service and proportionate remedy (s 54); alternative dispute resolution (s 70).
- **Electronic Communications and Transactions Act 25 of 2002:** sections 73–78 contain conditional intermediary-liability limitations, take-down procedures and monitoring provisions. Do not describe these as blanket immunity. Section 75 includes conditions such as a designated infringement-notice agent and expeditious action on qualifying notices; legal advice must determine applicability to Simatu's actual service.
- Other laws and professional rules may apply by category (for example health professions, electrical work, building, childcare, transport or financial/legal services). The policy must not invent one universal licence rule; the relevant regulator and current statutory requirements must be checked before enabling each restricted category.

### Primary references
- POPIA Act (Justice Department): https://www.justice.gov.za/legislation/acts/2013-004.pdf
- Information Regulator POPIA FAQ and security compromise guidance: https://inforegulator.org.za/popia/ and https://inforegulator.org.za/2025/08/19/fact-sheet-handling-of-security-compromises/
- Consumer Protection Act (Government of South Africa): https://www.gov.za/documents/consumer-protection-act
- ECTA (Department of Communications and Digital Technologies): https://www.dcdt.gov.za/sites/default/files/legislation/Electronic%20Communications_and_Transactions_Act_No._25_of_2002.pdf

## 5. Mandatory launch/legal decision register

The policy must leave the following explicitly unresolved until approved by the owner and relevant professional advisers:

1. The legal character of Simatu's relationship with each provider and client; whether and when Simatu acts as intermediary, agent, representative, supplier, responsible party or operator.
2. Required provider evidence and screening per service category, including lawful basis and safeguards for criminal-record or other sensitive checks.
3. Restricted/prohibited categories and professional licensing requirements, including health, financial, legal, childcare, transport, electrical, building and other regulated activities.
4. Safeguarding model for minors and vulnerable clients, in-home services, emergencies and incidents.
5. Insurance requirements and allocation of liability for provider negligence, injury, property damage and professional malpractice.
6. Whether any client money or deposits may ever be received by Simatu; if so, payment-provider, safeguarding, trust/escrow, refunds, chargebacks, tax and reconciliation review.
7. Cancellation, no-show, rescheduling and refund rules, including category-specific practices and statutory rights.
8. Complaint service levels, investigation authority, independent appeal and external ADR/referral pathways.
9. Data retention periods, privacy-notice wording, responsible-party/operator mapping, cross-border processing and provider data-sharing terms.
10. Public-facing verification labels, review moderation and any paid ranking or promotion disclosure.

## 6. Implementation boundaries

- This task is policy and governance design only.
- No provider/client accounts, profiles, messaging, enquiry, booking, reservation, calendar, deposit, payment, review, notification or trust-badge functionality is to be implemented.
- No database schema, Auth configuration, storage bucket, third-party integration, payment integration or deployment changes.
- The current Moodboard and Super Admin foundation remains untouched.
- The new policy is a draft for legal review, not a claim of regulatory certification or final legal advice.

## 7. Verification
- Confirm all policy text uses service-provider-only language and does not reintroduce stores, products or commerce.
- Check all legal section references against official texts and preserve the distinction between legal requirements and recommended controls.
- Confirm no platform custody of client money, universal deposit percentage, cancellation fee or unsupported provider-vetting claim is introduced.
- Confirm communications are specified only as principles, not as a selected channel or implemented feature.
- Run documentation/governance checks and repository-wide searches for obsolete terminology introduced by the new documents.
