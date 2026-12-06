---
id: theme
version: 1
description: Strategic goal / bet. Container for epics; not built directly.
appliesTo: [portfolio]
fields:
  - { key: title, type: string, required: true }
  - { key: goal, type: markdown, required: true }
  - { key: outcomeMetric, type: string, required: true, hint: "semantic ID, e.g. m.royalty_base_leakage" }
  - { key: target, type: string, required: true }
  - { key: horizon, type: string, required: true, hint: "e.g. 2027-Q2" }
  - { key: allocationPct, type: number, required: true }
  - { key: owner, type: string, required: true }
requiredSections: [Goal, Outcome metric, Why now, Non-goals, Epics]
---
# {{id}}: {{title}}

## Goal
{{goal}}

## Outcome metric
{{outcomeMetric}}: target {{target}} by {{horizon}}

## Why now
<evidence: customer, market, platform rewrite>

## Non-goals
- …

## Epics
(rolled up by the engine)

Capacity allocation: {{allocationPct}}% · Owner: {{owner}}
