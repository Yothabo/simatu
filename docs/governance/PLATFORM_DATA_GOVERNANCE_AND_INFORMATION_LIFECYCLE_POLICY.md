# Platform Data Governance and Information Lifecycle Policy

**Document ID:** DOC-GOV-CCBFEFFEA0  
**Version:** 2.0 (draft for approval)  
**Status:** Draft — service-marketplace alignment  
**Owner:** Platform governance / Information Officer  
**Approving authority:** Appropriate company governance authority  
**Jurisdictional baseline:** South Africa (POPIA)  
**Review:** Annually and on material changes or incidents

## 1. Purpose and scope

This policy governs information created, collected, received, accessed, used, shared, retained and disposed of by Simatu in operating its service-provider discovery marketplace and platform administration.

The approved product boundary is service-provider-only. Simatu's Moodboard categories and subcategories describe services. Stores, ready-made product sales, inventory, product orders, fulfilment and multi-store customer records are not part of the approved product model and must not be used as assumptions in new data designs.

This policy applies to platform personnel, authorised contractors, independent service providers and clients to the extent they interact with Simatu or process personal information under an applicable arrangement. It does not make every provider an employee, agent, operator or data processor of Simatu. The legal role for each processing activity must be determined from the actual purposes, means and contractual relationship.

This policy governs information only. It does not authorise any new client/provider account, messaging, enquiry, booking, reservation, payment or deposit functionality.

## 2. Governance principles

1. Define and document a specific purpose before collecting or using information.
2. Identify the responsible party and any operator for each processing activity.
3. Collect the minimum information reasonably necessary for that purpose.
4. Be transparent about purposes, recipients, rights and consequences.
5. Restrict access to authorised persons with a legitimate need.
6. Protect confidentiality, integrity and availability using reasonable technical and organisational safeguards.
7. Keep information accurate, relevant and appropriately current.
8. Retain information only as long as justified by law, contract or a documented legitimate purpose.
9. Dispose of information securely when retention is no longer justified, subject to lawful holds.
10. Preserve evidence and auditability for material access, decisions, incidents and changes.
11. Assess new purposes, data fields, integrations and cross-border transfers before they are introduced.
12. Do not treat possession of data as ownership or unrestricted permission to use it.

## 3. Roles and accountability

### 3.1 Company governance and Information Officer

The company must maintain the Information Officer and Deputy Information Officer arrangements required by POPIA. The Information Officer oversees privacy governance, regulator engagement, data-subject request handling and relevant compliance reporting.

### 3.2 Responsible party

The responsible party for a processing activity determines its purpose and means, alone or jointly, as defined by applicable law. It must document that role and discharge the applicable duties.

### 3.3 Operator

An operator processes personal information for a responsible party under the relevant authority. Operator access must be limited to the authorised purpose and governed by a written contract that addresses confidentiality and appropriate security measures. An operator must notify the responsible party immediately when there are reasonable grounds to believe personal information has been accessed or acquired by an unauthorised person.

### 3.4 Independent service provider

A provider may act as a separate responsible party for information used to operate its own business and deliver its own service. In another activity, a provider may process information under an arrangement with another responsible party. The relationship must be assessed per activity; it must not be assumed from marketplace membership.

### 3.5 System and information owners

System owners maintain technical controls, availability, integrity, backup and access management. Information owners are accountable for the approved purpose, quality, classification, retention and permitted use of the information category.

### 3.6 Authorised platform roles

Administrative, support, security, finance or other platform access must be separately authorised, least-privileged, attributable and reviewed. A role title alone does not confer unrestricted access to client or provider records.

## 4. Processing inventory

Before a new processing activity is launched, maintain an inventory entry containing:
- activity and data category;
- purpose and lawful basis/justification;
- responsible party and operator roles;
- data subjects and information types;
- collection source and method;
- recipients, integrations and sub-processors;
- system and storage location;
- classification and risk;
- access roles and security safeguards;
- retention trigger, period and disposal method;
- cross-border transfer assessment, if applicable;
- data-subject notice and rights route; and
- owner, review date and approval evidence.

The inventory must be updated when the purpose, data fields, recipients, systems, service categories or legal roles change.

## 5. Information classification

| Classification | Examples | Minimum handling |
|---|---|---|
| Public | Published service category descriptions, public provider information intentionally disclosed, approved public notices | Accuracy review; publish only approved information |
| Internal | Non-sensitive operating procedures, internal project plans, general administrative records | Authenticated access for authorised personnel |
| Confidential | Provider agreements, client/provider correspondence, complaint records, commercial terms, non-public business records | Need-to-know access, secure transmission and access logging |
| Restricted | Credentials, identity documents, authentication secrets, special personal information, payment credentials, security incident evidence, legally privileged material | Strong access restrictions, encryption, secure storage, auditable access and strict retention |

Classification must reflect the sensitivity of the actual content. A record containing several classes must receive the highest applicable handling standard.

## 6. Purpose limitation and data minimisation

Personal information may be collected and processed only for a defined, lawful and specific purpose. It must be adequate, relevant and not excessive in relation to that purpose.

Do not collect information merely because it might be useful later. Optional profile details must be distinguished from information genuinely required to provide a requested service. Do not require a permanent account where a lower-data method can reasonably fulfil the purpose.

A new or materially different use requires a documented compatibility/lawfulness assessment, updated notice and any required consent or other legal step before use. Service information must not be silently repurposed for marketing, profiling or unrelated analytics.

## 7. Data quality and subject rights

Reasonable steps must be taken to ensure personal information is complete, accurate, not misleading and updated where necessary, having regard to its purpose.

Provide a process to receive, authenticate and respond to requests for access, correction, deletion where legally permissible, objection, consent withdrawal and other rights under applicable law. Authentication must be proportionate and must not expose another person's information. Requests and decisions must be recorded, including any lawful reason for refusing or limiting a request.

## 8. Access control and confidentiality

Access must be role-based and limited to the minimum necessary:
- platform administration: platform governance and approved administration;
- support: information needed to resolve an assigned matter;
- security: information needed to investigate and mitigate security risk;
- legal/privacy: information needed for advice, rights requests or compliance;
- finance: only records necessary for an approved financial process;
- provider: only information the provider is authorised to receive for its own service and legal duties; and
- client: their own information and information properly disclosed for an intended service.

Controls must include unique identities, authentication, least privilege, timely revocation, periodic access review, confidentiality obligations and logs for material privileged access. Temporary access requires a defined purpose, scope, approver, expiry and audit record.

No provider may access another provider's private client records merely because both participate in the marketplace. No client may access another client's information. Platform administrators must not browse private records without an authorised operational, security, legal or governance purpose.

## 9. Security safeguards and incident response

The responsible party must implement appropriate, reasonable technical and organisational measures under POPIA section 19, including risk identification, safeguards, regular verification and continuous improvement.

Minimum controls should include:
- secure authentication and privileged-session controls;
- encryption in transit and at rest where appropriate to risk;
- secret and credential management;
- secure development, testing and change review;
- vulnerability and dependency management;
- backup, recovery and integrity checks;
- monitoring and auditable access;
- secure disposal and media handling;
- operator and sub-processor oversight; and
- incident detection, containment, investigation and remediation.

An operator must notify the responsible party immediately when there are reasonable grounds to believe personal information has been accessed or acquired by an unauthorised person. The responsible party must assess and, where section 22 applies, notify the Information Regulator and affected data subjects as soon as reasonably possible after discovery. The Information Regulator states that there is no low-risk threshold for section 22 reporting; all security compromises must be reported. Do not delay statutory notification merely to complete an internal investigation. Follow the regulator's current eServices process and legal advice.

Incident records must be access-restricted and capture discovery, scope, affected systems/data subjects, containment, evidence, decisions, notifications, remediation and lessons learned. Do not put secrets or unnecessary personal information in general logs.

## 10. Sharing, operators and third parties

Personal information may be shared only where necessary, authorised and consistent with the documented purpose and applicable law.

Before appointing an operator or connecting a third party, assess:
- exact information and purpose;
- responsible party/operator roles;
- security and confidentiality measures;
- written contract and instructions;
- sub-processors and onward disclosures;
- data location and cross-border access;
- retention, return and deletion;
- incident notification and cooperation;
- audit/evidence rights; and
- termination and access revocation.

Platform infrastructure suppliers (hosting, database, authentication, email, monitoring and similar vendors) are governed by the separate vendor management policy. Marketplace service providers are not automatically platform operators or infrastructure vendors.

## 11. Cross-border processing

Before transferring personal information outside South Africa or permitting offshore access, assess POPIA section 72 and any other applicable restrictions. Document the recipient, destination, purpose, safeguards, contractual mechanism, onward transfer controls and any required authorisation or consent. Do not assume that use of a cloud service alone resolves the legal analysis.

## 12. Retention, archiving and legal holds

Maintain a retention schedule for each information category. Determine periods from applicable law, contractual duties, legitimate operational needs and limitation periods, not from one universal default.

The schedule must specify:
- information category and purpose;
- retention start event;
- statutory/contractual requirement;
- approved period and rationale;
- archival conditions and access;
- deletion/anonymisation method;
- legal-hold conditions; and
- accountable owner.

Archiving does not remove personal information from POPIA. Archived information remains protected and must not be retained indefinitely merely because storage is inexpensive.

A legal hold may suspend routine deletion only where a specific claim, investigation, regulatory request or legal duty justifies it. The hold must identify the scope, owner, reason, start date and review/release conditions.

## 13. Secure disposal and deletion

When retention ends and no lawful hold or other valid basis remains, securely delete or irreversibly anonymise the information from active systems and scheduled copies in accordance with the approved disposal process.

Deletion must consider replicas, exports, caches, attachments, third-party systems and backups. Where immediate removal from immutable backups is not technically feasible, isolate the data, prevent ordinary use, apply the backup expiry schedule and ensure it is not restored into active use without reapplying deletion requirements.

Record material deletion actions and exceptions. Do not retain data “just in case” or use archival status to evade deletion rights.

## 14. Marketing and communications data

Service/transactional communications must be separated from direct marketing. A request for a service, provider contact detail or prior transaction does not automatically authorise marketing.

Electronic direct marketing must comply with POPIA section 69 and applicable regulator guidance. Record the consent or the narrowly applicable existing-customer exception relied on, sender identity, channel, date, notice version and opt-out. Maintain a suppression record sufficient to honour opt-outs without continuing marketing.

## 15. Data subject requests and complaints

Publish a clear contact route for privacy requests and complaints. Verify identity proportionately, record the request and relevant statutory timeframe, assign an accountable owner, preserve evidence and provide a reasoned response. Escalate complaints to the Information Officer where required. Do not promise rights beyond applicable law or obstruct statutory complaint routes to the Information Regulator.

## 16. Auditability and governance

Maintain appropriate records of:
- material access to restricted information;
- changes to permissions and privileged roles;
- data exports and external disclosures;
- consent and marketing suppression;
- data-subject requests;
- retention exceptions and legal holds;
- operator assessments and contracts;
- incidents and notifications; and
- policy approvals and material changes.

Audit records must be protected against unauthorised alteration and must themselves follow purpose limitation and retention rules.

## 17. New feature and category gate

Before launching a new service category or capability that processes personal information, complete a privacy and security assessment covering purpose, data minimisation, legal roles, notice, lawful basis, access, recipients, retention, risk, safeguarding, cross-border processing and incident response. Higher-risk processing requires a documented impact assessment and legal/privacy review.

No future client/provider communication, enquiry, booking, reservation, calendar, deposit or payment feature is approved merely by this policy. Each requires its own product and legal design.

## 18. Review and approval

The Information Officer and platform governance owner must review this policy at least annually and after a material incident, law/regulator change, new data category, new integration, cross-border transfer or material architecture change.

This policy remains a draft until formally approved. Approval must identify the version, approving authority, date and any outstanding conditions.
