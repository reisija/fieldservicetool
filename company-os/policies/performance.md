---
type: policy
pack: performance
owner: Alex ze PM
source:
  - docs/12-governance-traceability.md §9
  - docs/14-validation-handoffs-autonomy.md §11
  - company-os/nfr-baseline.md#latency
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Policy pack: performance

Applies when the change has the label `perf`. The engine adds the label when a work order touches route files (P23).

| Rule | Requirement | Stage | Check |
|---|---|---|---|
| `performance.targets` | design.md has **NFR targets** as testable scenarios: endpoint, load, p95 budget, evidence | spec (readiness, P24) | deterministic (section present) |
| `performance.p95` | The load smoke test (Node, no dependencies) measures p95 per touched endpoint within the `nfr-baseline.md#latency` budget | verify | deterministic |
| `performance.ratchet` | p95 per touched endpoint is no more than 10% worse than base | verify | deterministic |
| `performance.queries` | List endpoints are paged (≤ 100 rows) and use an index on the tenant key | review | reviewer-judged (performance) |
| `performance.budget-change` | A spec may tighten a budget. Loosening one needs a G2 decision. | spec | reviewer-judged (performance) |

Laptop numbers are indicative. The base comparison is the fair part. A violation blocks the stage (doc 12 §4).
