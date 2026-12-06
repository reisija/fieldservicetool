---
id: epic
version: 1
description: Large initiative with a testable hypothesis. Always goes through planning, which splits it into features.
appliesTo: [draft, planning, G5_outcome]
fields:
  - { key: title, type: string, required: true }
  - { key: parent, type: string, required: true, hint: "theme ID" }
  - { key: who, type: string, required: true }
  - { key: problem, type: markdown, required: true }
  - { key: solution, type: string, required: true }
  - { key: benefit, type: string, required: true }
  - { key: indicator, type: string, required: true, hint: "semantic metric ID + target" }
  - { key: appetite, type: enum, options: [small-batch, big-batch, custom] }
  - { key: size, type: enum, options: [XS, S, M, L, XL] }
requiredSections: [Hypothesis, Evidence, MVP, Non-goals, Features, Risks]
---
# {{id}}: {{title}} (parent {{parent}})

## Hypothesis
For **{{who}}**, who **{{problem}}**, the **{{title}}** is a **{{solution}}** that **{{benefit}}**.
We'll know we're right when **{{indicator}}**.

## Evidence
- <interviews, data, tickets; link sources>

## MVP
<smallest set of features that tests the hypothesis>

## Non-goals
- …

## Features
| ID | Feature | MVP? | Depends on | Status |
|---|---|---|---|---|

## Risks
- <labels: money / tenancy; unknowns → spikes>

Appetite: {{appetite}} · Size: {{size}}
