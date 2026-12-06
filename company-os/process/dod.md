---
type: process
owner: Alex ze PM
source: [company-os/constitution.md, docs/04-workflow-state-machine.md §4, docs/14-validation-handoffs-autonomy.md]
reviewBy: 2027-03-01
status: draft
confidence: inferred
---
# Definition of Done (change → done)

1. Every scenario has executed evidence; anything else is UNVERIFIED (P15).
2. `npm run check` passes: lint, tests, parity, tenancy, secret scan.
3. Tenant-leak tests cover every new or changed endpoint.
4. Money changes: parity 100%, audit entries present, one rounding point documented.
5. Events from the spec emitted as in [[analytics/event-taxonomy]].
6. Code health not worse than base (P13).
7. G4 accepted by a human; author ≠ reviewer (P8).
8. Decision record written to `decisions/`; release note drafted.
9. Context gaps found during the change filed as retro proposals (doc 17 C4).
