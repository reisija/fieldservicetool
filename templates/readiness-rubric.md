---
id: readiness-rubric
version: 1
description: Verifier rubric for spec readiness (generator-verifier loop). Score 0-100.
appliesTo: [spec]
fields:
  - { key: score, type: number }
  - { key: gaps, type: list, hint: "each: criterion, gap, fix" }
---
# Readiness rubric

| # | Criterion | Weight | Pass when |
|---|---|---|---|
| 1 | Problem traceability | 10 | The proposal "Why" maps to the intent problem and evidence |
| 2 | Testable scenarios | 20 | Every requirement has a WHEN/THEN scenario with an Evidence line |
| 3 | Edge cases | 15 | Empty, invalid, concurrent, boundary, and permission-denied cases are covered where relevant |
| 4 | NFRs quantified | 10 | Performance and scale numbers are stated, not "fast" |
| 5 | Tenancy | 10 | RLS and leak tests are listed, or n/a is justified |
| 6 | Money correctness | 10 | Rounding, idempotency, and parity are listed, or n/a is justified |
| 7 | Events and success metric | 10 | Events follow the taxonomy, and the metric has a target and window |
| 8 | G2 decisions reflected | 5 | Every G2 decision appears in design.md |
| 9 | Work orders bounded and traced | 5 | Spikes come first. Each work order has `traces_to`, acceptance criteria, `allowed_paths`, and `out_of_scope`. No orphan requirement. |
| 10 | Agent-buildable | 5 | No undefined terms against the glossary, and no "TBD" |

**Blocking checks.** These are pass/fail, not weighted. Any failure fails readiness regardless of score (doc 16 §7):
- **Clarifications closed**: no open clarification questions.
- **Right-sized**: requirements and scenarios are within the size budget for the complexity tier, and no work order is L-sized.
- **Functional/technical separation**: `specs/` contains behavior only, with no table names, libraries, or code paths.
- **NFR targets present (P24)**: every category that the labels or `company-os/nfr-baseline.md` require has a target written as a testable scenario.
- **Label-required sections (P23)**: Data inventory (`pii`), Threat model (`security`), UX states (`ui`), and Rollback plan (`data-migration` or any schema change) are present and not "n/a".
- **Rollout present (P25)**: a feature change names its flag key, owner, expiry, and canary steps.
- **Experiment pre-registered (P26)**: if the intent has an experiment, the primary metric is a semantic ID, its events exist in the event taxonomy, and the engine computed the sample size.

Labels raise the bar: `money` requires criterion 6 to be at full marks, and `tenancy` requires criterion 5 to be at full marks.
