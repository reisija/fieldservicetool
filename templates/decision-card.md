---
id: decision-card
version: 1
description: G2 card for one unresolved trade-off
appliesTo: [G2_tradeoffs]
fields:
  - { key: itemId, type: string }
  - { key: choice, type: string }
  - { key: custom, type: markdown, required: false }
  - { key: approver, type: string, required: true }
  - { key: rationale, type: markdown, required: true }
requiredSections: [Question, Options, Decision]
---
# {{itemId}}: <question>

## Options
| Option | Held by | Argument | Cost / effort implication |
|---|---|---|---|

## Decision
Chosen: {{choice}}
Rationale: {{rationale}}
Approver: {{approver}} · {{ts}}
