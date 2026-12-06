---
id: scoring-card
version: 1
description: Per-change scoring record. Inputs are proposed by agents or the semantic layer, confirmed by a human, and the score is computed by the engine (P19).
appliesTo: [intake, G1_framing, spec, G5_outcome]
fields:
  - { key: model, type: string, required: true, hint: "e.g. rice@1, wsjf@1, {composite:[moscow@1,rice@1]}" }
  - { key: sizing, type: string, required: true, hint: "e.g. composite-ai-effort@1" }
  - { key: inputs, type: list, required: true, hint: "each: key, value, proposedBy, evidence[], confidence, confirmedBy, editReason?" }
  - { key: result, type: object, hint: "engine-computed: score, class, rank, explain" }
requiredSections: [Model, Inputs, Result, Calibration]
---
# Scoring: {{title}}

## Model
prioritization {{model}} · sizing {{sizing}}

## Inputs
| Input | Value | Proposed by | Evidence | Confidence | Confirmed by | Edit reason |
|---|---|---|---|---|---|---|

## Result (computed by the engine)
score · class · rank in backlog · explanation · sensitivity (smallest input change that flips rank)

## Calibration (filled after G3 and G5)
| Stage | Estimated | Actual | Error |
|---|---|---|---|
| Effort (after G3 re-size) | | | |
| Impact (at G5) | | | |
