---
id: openspec-extensions
version: 1
description: Sections the spec writer must add on top of OpenSpec defaults (proposal.md, design.md, tasks.md, specs/)
appliesTo: [spec]
requiredSections:
  proposal.md: [Why, What changes, Impact, Success metric, Out of scope, Clarifications]
  design.md: [Context, Decisions, Data model, API, Integration points, Non-functional requirements, Tenancy, Money correctness, Events, Risks and rollback, Alternatives rejected]
  tasks.md: [Tasks]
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
