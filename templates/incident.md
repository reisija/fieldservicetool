---
id: incident
version: 2
description: Live incident record. Timeline is engine-generated (scribe); hypotheses from investigator seat; decisions by the incident commander.
appliesTo: [incident]
fields:
  - { key: id, type: string, hint: "INC-<n>" }
  - { key: target, type: enum, options: [demo-app, factory], required: true }
  - { key: severity, type: enum, options: [SEV1, SEV2, SEV3, SEV4], required: true }
  - { key: incidentType, type: enum, required: true, options: [performance, money-correctness, tenant-leak, outage, data-loss, canary-failure, factory-release, factory-self-check, other], hint: "Incident types, doc 21 §2.1. data-loss is the DR scenario (restore within RTO, measure loss against RPO)." }
  - { key: area, type: string, required: true, hint: "theme / epic / feature ID" }
  - { key: ic, type: string, required: true }
  - { key: affectedTenants, type: list }
  - { key: suspectedChanges, type: list }
  - { key: seeded, type: boolean, hint: "true for demo-planted incidents" }
requiredSections: [Summary, Impact, Timeline, Hypotheses, Mitigation, Comms, Links]
---
# {{id}} · {{severity}} · {{incidentType}} · {{target}} · area {{area}}

## Summary
<one paragraph, plain language>

## Impact
tenants/locations: … · money affected: … · duration: …

## Timeline (engine-generated)
| ts | event | actor |
|---|---|---|

## Hypotheses (investigator)
| # | Hypothesis | Evidence | Confidence | Status |
|---|---|---|---|---|

## Mitigation
| Step | Runbook | Proposed by | Approved by (P21) | Result |
|---|---|---|---|---|

## Comms
| Audience | Draft | Approved | Sent |
|---|---|---|---|

## Links
suspected changes · bug · freeze · postmortem
