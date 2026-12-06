---
id: experiment
version: 1
description: Experiment pre-registration and readout. One entry per experiment in company-os/analytics/experiments.md. Statistics are computed by the engine, never by an agent (P26).
appliesTo: [spec, G3_spec_freeze, learn, G5_outcome]
fields:
  - { key: id, type: string, required: true, hint: "EXP-<change>-<n>" }
  - { key: hypothesis, type: markdown, required: true, hint: "If <change>, then <primary metric> moves by <MDE> for <unit>, because <reason>" }
  - { key: primaryMetric, type: string, required: true, hint: "semantic metric ID from company-os/semantic/metrics.yaml (doc 17 S4)" }
  - { key: guardrails, type: list, required: true, hint: "semantic IDs of counter-metrics (doc 13)" }
  - { key: unit, type: enum, options: [location, franchisor], default: location, hint: "never the individual user" }
  - { key: design, type: object, required: true, hint: "mde, alpha, power, maxDays, method (fixed-horizon | sequential)" }
  - { key: sampleSize, type: object, hint: "engine-computed at G3: units per arm, expected duration" }
  - { key: readout, type: object, hint: "engine-computed: test (z-test | welch-t), effect, interval, p-value, horizon reached" }
  - { key: dataSource, type: enum, options: [real, synthetic], required: true }
  - { key: decision, type: enum, options: [keep, iterate, roll-back, cancel] }
requiredSections: [Hypothesis, Pre-registration, Readout, Decision]
---
# {{id}}: {{hypothesis}}

## Hypothesis
{{hypothesis}}

## Pre-registration (fixed at G3)
| Primary metric | Guardrails | Unit | MDE | Alpha | Power | Max days | Method | Units per arm (engine) |
|---|---|---|---|---|---|---|---|---|

## Readout (computed by the engine)
| Metric | Control | Variant | Effect | Interval | p-value | Horizon reached |
|---|---|---|---|---|---|---|

Data source: {{dataSource}}. Synthetic data is labelled synthetic and never counted as evidence.

## Decision (G5)
{{decision}}, with reasons
