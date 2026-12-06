---
id: postmortem
version: 1
description: Blameless postmortem. Drafted by agent (≠ investigator model), approved at PM1. Incident closes only when all action items exist as changes.
appliesTo: [postmortem]
fields:
  - { key: incident, type: string, required: true }
  - { key: originChanges, type: list, hint: "confirmed attribution, or 'unattributed' + reason" }
  - { key: actions, type: list, required: true, hint: "each: type (spec-delta|policy|benchmark-fixture|company-os|runbook|seat-tuning|slo), changeId, owner" }
requiredSections: [Summary, Impact, Timeline, Root cause, Which gate should have caught it, What went well, Action items]
---
# Postmortem: {{incident}}

## Summary

## Impact
duration · tenants · money · MTTA / MTTM / MTTR

## Timeline
(from incident record)

## Root cause
<technical + process; 5 whys welcome; no blame>

## Which gate should have caught it, and why didn't it?
| Gate / control | Should it have caught this? | Why it didn't | Fix |
|---|---|---|---|

## What went well

## Action items (each is a change)
| Type | Description | Change ID | Parent | Owner |
|---|---|---|---|---|
| benchmark-fixture | Reproduce this escape (mandatory for SEV1/SEV2) | | | |
