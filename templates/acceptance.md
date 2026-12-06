---
id: acceptance
version: 1
description: G4 acceptance sheet. The engine pre-fills evidence; the human ticks scenarios.
appliesTo: [G4_acceptance]
fields:
  - { key: decision, type: enum, options: [accept, reject-to-build, reject-to-spec] }
  - { key: approver, type: string, required: true }
  - { key: notes, type: markdown }
requiredSections: [Scenarios, Gate results, Review summary, Cost, Decision]
---
# Acceptance: {{title}}

## Scenarios
| ✓ | Scenario | Evidence type | Evidence (link) |
|---|---|---|---|

## Gate results
tests · parity · tenancy · lint · secret scan (pass/fail, loop count)

## Review summary
| Reviewer | Verdict | Non-blocking findings carried |
|---|---|---|

## Cost
forecast $<x> · actual $<y> · calls <n> · loops spec/build/review <a/b/c>

## Decision
{{decision}}, {{approver}}, {{ts}}
{{notes}}
