---
type: process
owner: Alex ze PM
source: [docs/06-templates.md, docs/16-sdd-concept-coverage.md, docs/17-semantic-and-context-layer.md §3]
reviewBy: 2027-03-01
status: draft
confidence: inferred
---
# Definition of Ready (intent → spec)

An intent is ready for the council when all are true:
1. Problem stated without a solution; affected persona named (persona files are hypotheses, so cite real evidence separately).
2. Evidence listed. Synthetic personas don't count (Q-F2).
3. Labels set (`money`, `tenancy`, …) and profile chosen.
4. Success metric references a semantic ID in `semantic/metrics.yaml` (S1), or the intent proposes a new one.
5. Out of scope stated; checked against [[strategy/non-goals]].
6. Every domain term used is in [[domain/glossary]], or listed as an open question.
7. Applicable rules cited ([[domain/rules/royalty]], [[domain/rules/tenancy]], [[domain/money]]).
