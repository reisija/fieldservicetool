---
id: outcome-review
version: 1
description: Post-release assessment read at G5 (doc 11 §3.1). The engine computes the numbers, the learn seat explains them, and the human decides (P27).
appliesTo: [learn, G5_outcome]
fields:
  - { key: change, type: string, required: true }
  - { key: windowDays, type: number, required: true, hint: "from profile learn.windowDays; the north star uses 30" }
  - { key: successMetric, type: object, required: true, hint: "semantic ID, target, actual (engine)" }
  - { key: guardrails, type: list, required: true, hint: "each: semantic ID, threshold, actual (engine)" }
  - { key: canary, type: string, required: true, hint: "link to the canary analysis record (doc 12 §10.2)" }
  - { key: adoption, type: object, hint: "flag exposure per step, usage events" }
  - { key: escapes, type: list, hint: "defect.escaped and incidents attributed since release" }
  - { key: cost, type: object, hint: "forecast vs actual USD" }
  - { key: feedback, type: list, hint: "each: quote or note, source, label (real | synthetic)" }
  - { key: experiment, type: string, hint: "link to templates/experiment.md entry, if any" }
  - { key: decision, type: enum, options: [keep, iterate, roll-back, cancel], required: true }
requiredSections: [Success metric, Guardrails, Adoption, Quality since release, Cost, Feedback, Decision]
---
# Post-release assessment: {{change}} ({{windowDays}} days)

## Success metric
| Semantic ID | Target | Actual (engine) | Met? |
|---|---|---|---|

### Desired outcomes (only if the intent names a `job`, doc 10 §2.1)
| Outcome ID | Semantic ID or `none yet` | Baseline | Actual (engine) | Moved as intended? |
|---|---|---|---|---|

## Guardrails
| Semantic ID | Threshold | Actual (engine) | Canary verdict |
|---|---|---|---|

## Adoption
Flag exposure per step, and usage events.

## Quality since release
Escaped defects and incidents attributed to this change.

## Cost
Forecast vs actual.

## Feedback
Each item labelled by source. Synthetic feedback is labelled synthetic.

## Experiment readout (if any)
{{experiment}}

## Decision (G5)
{{decision}}, with reasons. Iterate → linked follow-up intent. Roll back → flag off and a removal change. Cancel → removal intent.
