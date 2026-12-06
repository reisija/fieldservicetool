---
type: policy
pack: resilience
owner: Alex ze PM
source:
  - docs/12-governance-traceability.md §9
  - docs/15-local-delivery-stack.md §10
  - company-os/nfr-baseline.md#rpo-rto
  - company-os/nfr-baseline.md#backup
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Policy pack: resilience

Applies when the change has the label `data-migration`, which the engine adds for any schema change (P23).

| Rule | Requirement | Stage | Check |
|---|---|---|---|
| `resilience.rollback-plan` | design.md has a **Rollback plan**: down migration or tested restore, data reversal, RPO and RTO impact | spec (readiness, P24) | deterministic (section present) + architecture reviewer |
| `resilience.reversible` | Each migration ships a down file or a tested restore. Verify applies up → down → up on a scratch database. | verify | deterministic |
| `resilience.no-destructive` | No dropped column or table in the same release that stops writing to it | review | reviewer-judged (architecture) |
| `resilience.ops-readiness` | Tier B: runbook, alerts, tested rollback, and a restore drill within 30 days | R1 | deterministic (checklist, doc 15 §10.4) |
| `resilience.restore-drill` | A monthly restore drill meets RTO and RPO, recorded as a `fast` change | cadence (doc 22 §2) | deterministic (drill evidence) |

RPO and RTO values are hypotheses (Q-I2). A violation blocks the stage (doc 12 §4).
