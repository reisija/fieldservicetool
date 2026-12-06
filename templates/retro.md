---
id: retro
version: 1
description: Factory-tuning retro after G4. Proposes edits to context, templates, seats, or evals.
appliesTo: [retro]
fields:
  - { key: proposals, type: list, hint: "each: target (company-os|template|seat|eval|profile), file, change, reason, evidence" }
requiredSections: [What happened, Where gates caught problems, Spec defects, Tuning proposals]
---
# Retro: {{title}}

## What happened
forecast vs actual cost · loops · time in human gates

## Where gates caught problems
| Gate | What it caught | Would it have shipped otherwise? |
|---|---|---|

## Spec defects
<questions the builder had to ask or assumptions it made, which show what the spec missed>

## Tuning proposals
| Target | File | Proposed change | Reason / evidence |
|---|---|---|---|
