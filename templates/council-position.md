---
id: council-position
version: 1
description: One seat's position in a council round
appliesTo: [council]
fields:
  - { key: seat, type: string }
  - { key: round, type: number }
  - { key: position, type: markdown, hint: "max 150 words" }
  - { key: concerns, type: list, hint: "each: concern, severity (blocker|major|minor), evidence" }
  - { key: proposals, type: list }
  - { key: objections, type: list, hint: "each: target (seat or item), reason" }
  - { key: requirements, type: list, hint: "concrete NFR or acceptance items this seat demands in the spec" }
  - { key: confidence, type: number, hint: "0-1" }
requiredSections: [Position, Concerns, Requirements for the spec, Objections]
---
# {{seat}}, round {{round}}

## Position
<max 150 words, from this seat's lens only>

## Concerns
| Concern | Severity | Evidence |
|---|---|---|

## Requirements for the spec
- <testable requirement, e.g. "p95 rollup query < 300 ms for 500 locations">

## Objections
- <to seat/item>: <reason>

Confidence: {{confidence}}
