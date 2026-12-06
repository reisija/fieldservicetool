---
id: openspec-extensions
version: 1
description: Sections the spec writer must add on top of OpenSpec defaults (proposal.md, design.md, tasks.md, specs/)
appliesTo: [spec]
requiredSections:
  proposal.md: [Why, What changes, Impact, Success metric, Out of scope, Clarifications]
  design.md: [Context, Decisions, Data model, API, Integration points, Non-functional requirements, Tenancy, Money correctness, Events, Risks and rollback, Alternatives rejected]
  tasks.md: [Tasks]
conditionalSections:
  design.md:
    Data inventory: label pii (P23)
    Threat model: label security (P23)
    UX states: label ui (P23)
    NFR targets: label perf, or the categories nfr-baseline.md requires (P24)
    Rollback plan: label data-migration or any schema change (P23)
    Rollout: every feature change (P25)
    Experiment: intent has an experiment block (P26)
---
# OpenSpec extensions (ServiceMinder template set)

## proposal.md
Use the OpenSpec defaults, plus:
- **Success metric**: the metric name from `company-os/analytics/metrics.md`, a target, and an observation window.
- **Out of scope**: carried from the intent and refined by the council.

- **Clarifications**: Q / A / source / date for every ambiguity found in the clarify step (doc 16 §3). It must contain no open questions at G3.

## design.md
Use the OpenSpec defaults, plus these mandatory sections:
- **Integration points**: existing modules and APIs touched, contracts that must stay compatible, migration order.
- **Non-functional requirements**: performance budgets (p95), scale assumptions, audit, observability (traces, logs, alerts).
- **Tenancy**: which tables are touched, the RLS policy per table, and the leak tests to add. Write "n/a: <reason>" if not applicable.
- **Money correctness**: integer cents, rounding rule and where it applies, idempotency, and the parity fixtures covered. Write "n/a: <reason>" if not applicable.
- **Events**: the table of events (name, trigger, properties), following `analytics/event-taxonomy.md`.
- **Risks and rollback**: how to disable or revert.
- **Alternatives rejected**: from the council log and the G2 decisions.

### Conditional sections (doc 12 §9, §10)
Readiness treats a missing conditional section as a blocking failure (P24), not a lower score.

| Section | Required when | Contents |
|---|---|---|
| **Data inventory** | label `pii` | Each personal-data field: classification, purpose and lawful basis, retention, deletion and export (DSAR) path, consent, residency |
| **Threat model** | label `security` | STRIDE-lite: one line per threat that applies (spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege), with its mitigation and test |
| **UX states** | label `ui` | Empty, error, and loading states for each new screen, plus the WCAG 2.2 AA points that apply |
| **NFR targets** | label `perf`, or any category `nfr-baseline.md` requires | Each target as a testable scenario: endpoint, load, p95 budget, and the evidence (`perf-smoke`) |
| **Rollback plan** | label `data-migration`, or any schema change | Down migration or tested restore, data backfill and reversal, RPO and RTO impact against `nfr-baseline.md#rpo-rto` |
| **Rollout** | every feature change (P25) | Flag key, owner, expiry date, canary steps (internal or test tenant → named locations or % → all), and the guardrail metrics checked at each step |
| **Experiment** | the intent has an `experiment` block (P26) | Hypothesis, primary metric (semantic ID), guardrails, unit (location), MDE, alpha, power, maximum duration, and the engine-computed sample size and duration |

## specs/<capability>/spec.md (delta): user stories (doc 20 §3)
Each `### Requirement:` is a **user story** with an ID `S-<feature>.<n>`. The first line is "As a <persona>, I want <capability>, so that <benefit>", and the persona must exist in `company-os/customers/personas`. Stories must pass INVEST (readiness).

Each `### Requirement:` must have at least one `#### Scenario:` written in WHEN/THEN form, with an **Evidence** line:

```
#### Scenario: Royalty rounds once per period
- WHEN a franchisee has invoices of 10.005, 10.005 in a period at 6%
- THEN the royalty line equals the legacy oracle value for fixture R-017
- Evidence: parity R-017; test royalty.period-rounding
```

## tasks.md
- Order the tasks so that unknowns and spikes come first.
- Each task references the scenario IDs it satisfies.
