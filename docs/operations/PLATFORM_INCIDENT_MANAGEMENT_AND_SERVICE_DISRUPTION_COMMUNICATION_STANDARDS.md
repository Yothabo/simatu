> **Service-marketplace operations scope — 31 December 2026:** Preserve generic incident, monitoring, alerting and escalation controls. Monitor the actual service-only product: Moodboard discovery, provider capability and availability, service requests/offers, booking transitions, communications, support and platform administration. Do not create operational dependencies on retired stores, storefronts, inventory, goods checkout, orders or fulfilment. Avoid collecting message content or unnecessary personal information in logs. Financial wallet/commission alerts are not active until the financial policy is approved and implemented. Current runtime and deployment restrictions are governed by `AGENTS.md`.

---

# Platform Incident Management and Service Disruption Communication Standards

## Document Control

| Field | Value |
|---|---|
| Document ID | DOC-OPS-B5AC4F2A0D |
| Category | Operations |
| Version | Not recorded |
| Status | Not recorded |
| Document Owner | Not recorded |
| Approving Authority | Not recorded |
| Creation Date | Not recorded |
| Last Revision Date | Not recorded |
| Effective Date | Not recorded |
| Review Date | Not recorded |


## 1. Purpose

This specification defines how the organisation detects, records, assesses, responds to and communicates platform incidents.

It covers:
- Platform outages.
- Storefront and dashboard failures.
- Authentication and access failures.
- Order and payment processing disruptions.
- Database and infrastructure failures.
- Integration failures.
- Security incidents.
- Data integrity problems.
- Failed releases and unexpected feature behaviour.

The objective is to restore services safely while keeping affected users informed.

## 2. Incident Classification

Every incident MUST have a severity classification.

### Severity 1: Critical

Examples:
- Platform-wide outage.
- Confirmed unauthorised access to sensitive information.
- Major data loss or corruption.
- Widespread payment or order processing failure.

Requires immediate escalation and continuous incident coordination.

### Severity 2: High

Examples:
- Multiple stores unable to use essential functions.
- Significant dashboard or API disruption.
- Payment or fulfilment workflows materially degraded.
- Major security or integration issue with limited scope.

Requires urgent investigation and frequent updates.

### Severity 3: Moderate

Examples:
- One store experiencing a major feature failure.
- A non-critical workflow unavailable.
- A service experiencing limited degradation.

Requires assignment, investigation and progress communication.

### Severity 4: Low

Examples:
- Minor visual defects.
- Non-critical errors with available workarounds.
- Limited functionality issues that do not materially interrupt operations.

Requires tracking and resolution through normal support or development workflows.

## 3. Incident Ownership and Accountability

Every incident MUST have an assigned Incident Lead.

The Incident Lead is accountable for coordinating the incident response and ensuring that the requirements in this standard are applied. The Incident Lead MUST:

- Confirm and maintain the incident severity and affected scope.
- Coordinate investigation and response participants.
- Assign technical and operational responders.
- Maintain the incident record and decision history.
- Coordinate communications with affected audiences.
- Track mitigation, recovery and verification.
- Ensure that closure and post-incident review requirements are met.

The Incident Lead coordinates the response but does not replace the responsibilities of authorised technical, security, financial or store personnel.

Technical responders remain responsible for diagnosing and resolving their assigned issues.

Security incidents MUST involve authorised information-security and compliance personnel.

Where the Incident Lead changes, the transfer of responsibility MUST be recorded in the incident record.

## 4. Incident Lifecycle

Every incident MUST follow these stages:

1. Detected or reported.
2. Recorded.
3. Classified.
4. Assigned.
5. Scope and impact assessed.
6. Response initiated.
7. Users notified where required.
8. Mitigation applied.
9. Service recovery verified.
10. Resolution communicated.
11. Incident reviewed.
12. Record closed.

An incident MUST NOT be marked resolved solely because an error alert stopped firing.

## 5. Affected Audience Identification

The system MUST identify affected audiences using:
- Impacted platform services.
- Affected stores.
- Affected departments.
- Affected organisational units.
- Affected user groups.
- Relevant customer-facing workflows.

Incident communications MUST be scoped to the people who need the information.

A platform-wide incident MAY require a platform-wide announcement.

A single-store incident MUST NOT unnecessarily expose another store's operational details.

## 6. User Communication

For incidents requiring communication, the initial notice MUST state:

- That an incident is occurring.
- Which services or functions are affected.
- Who is affected.
- When the issue was detected, where known.
- What users may experience.
- Whether a workaround exists.
- Whether users need to take action.
- When the next update is expected.

The organisation MUST NOT invent a restoration time.

If the restoration time is unknown, the notice MUST say so.

Updates MUST be issued when the impact, recovery estimate or user action requirements materially change.

## 7. Communication Channels

Incident communications MAY use:
- In-app incident banners.
- Announcement centre.
- Email.
- Approved messaging channels.
- Direct operational contact for critical incidents.

Critical notices MUST use an appropriate channel that remains available during the affected service outage.

The platform MUST maintain an incident communication record even when normal in-app delivery is unavailable.

## 8. Workarounds and Operational Continuity

Where a safe workaround exists, the incident owner MUST ensure that instructions are communicated.

Workarounds MUST:
- Identify the affected workflow.
- Explain the temporary procedure.
- State any limitations.
- Avoid bypassing security controls.
- Explain how pending work will be reconciled after recovery.

Users MUST NOT be instructed to repeat payments or orders without checking whether the original transaction was recorded.

## 9. Security and Data Incidents

Security incidents MUST follow the security incident response process.

Access to incident details MUST be restricted according to sensitivity.

Public or user-facing communication MUST be coordinated with authorised security, legal and compliance personnel.

The organisation MUST preserve relevant evidence and audit records.

Incident communications MUST NOT expose credentials, vulnerabilities or sensitive personal information.

## 10. Recovery and Verification

Before declaring recovery, responders MUST verify the affected functions.

Verification MUST include relevant checks for:
- Service availability.
- Authentication and permissions.
- Store data isolation.
- Order and payment integrity.
- Database consistency.
- Integration status.
- Background processing.
- Notification delivery.

Where transactions may have been delayed or duplicated, reconciliation MUST be completed or explicitly tracked.

## 11. Resolution Communication

The resolution notice MUST state:
- Which services have been restored.
- Actual restoration time.
- Whether any limitations remain.
- Whether users need to retry or verify an action.
- Whether pending records require reconciliation.
- Where unresolved issues should be reported.

The organisation MUST distinguish restored service from complete resolution of all consequences.

## 12. Post-Incident Review

Severity 1 and Severity 2 incidents MUST receive a documented post-incident review.

Other incidents SHOULD receive a review where recurring failures or material business impact justify it.

The review MUST record:
- Incident timeline.
- Root cause, if established.
- Impacted services and audiences.
- Detection effectiveness.
- Response actions.
- Communication effectiveness.
- Recovery actions.
- Data or financial reconciliation.
- Corrective and preventive actions.
- Responsible owners and target dates.

The review MUST focus on improving systems and controls, not assigning blame without evidence.

## 13. Relationship With the Incident Response Playbook and Other Specifications

This standard defines the mandatory incident management, accountability, classification, communication, recovery declaration and review requirements.

The `INCIDENT_RESPONSE_PLAYBOOK.md` defines the operational procedures used to implement those requirements. Responders MUST follow the playbook when carrying out incident triage, containment, investigation, eradication, technical recovery, evidence preservation and specialist incident procedures.

Where the playbook describes operational steps, those steps MUST remain consistent with this standard. If a procedural instruction appears to conflict with a mandatory requirement in this standard, this standard takes precedence until the conflict is formally reviewed and resolved.

This standard MUST also operate with:

- INCIDENT_RESPONSE_PLAYBOOK.md
- PLATFORM_MONITORING_OBSERVABILITY_AND_ALERTING_STANDARDS.md
- PLATFORM_BUSINESS_CONTINUITY_AND_DISASTER_RECOVERY_PLAN.md
- PLATFORM_RELEASE_AND_DEPLOYMENT_GOVERNANCE_STANDARDS.md
- PLATFORM_CHANGE_COMMUNICATION_AND_FEATURE_ANNOUNCEMENT_STANDARDS.md
- UNIFIED_ORGANISATIONAL_EVENTS_AND_NOTIFICATION_ARCHITECTURE.md
- UNIFIED_ORGANISATIONAL_AUDIT_TRAIL_AND_CHANGE_HISTORY_SPECIFICATION.md
- PLATFORM_DATA_GOVERNANCE_AND_INFORMATION_LIFECYCLE_POLICY.md

## 14. Acceptance Criteria

Implementation is compliant only when:

- Incidents have unique records and severity classifications.
- Every active incident has an accountable owner.
- Affected audiences can be identified by organisational scope.
- User communications distinguish confirmed facts from estimates.
- Updates can be issued throughout an incident.
- Communication remains possible during platform outages.
- Workarounds do not bypass security or reconciliation controls.
- Recovery requires verification of affected workflows.
- Resolution notices explain outstanding user actions.
- Major incidents receive documented reviews.
- Corrective actions have owners and tracking.
- Incident records and communications are auditable.
