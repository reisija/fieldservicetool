---
type: rule
critical: true
applies-to: [royalty, invoicing]
owner: Alex ze PM
source:
  - https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/
  - https://getserviceminder.com/use-cases/franchisors
  - company-os/constitution.md
  - docs/08-demo-app-and-backlog.md §3
reviewBy: 2027-03-01
status: draft
confidence: inferred
---
# Rule: royalty calculation (demo app)

**Status: draft, unreviewed.** The real ServiceMinder royalty rules are not public. These rules are **inferred** for the demo; a finance stakeholder must confirm them before A3 runs. The parity oracle in `demo-app/legacy/` is the final word on expected values.

## Sourced principles
- R0. Royalties are computed from recorded jobs, invoices, and payments, not self-reported, "with contractual minimums built in" (question 4, https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/).
- Running totals update automatically (https://getserviceminder.com/use-cases/franchisors).

## Demo rules (inferred)
| ID | Rule |
|---|---|
| R1 | Base = `m.royalty_base`: sum of `issued` or `paid` invoice totals in the period, minus refunds recorded in the period. Integer cents. |
| R2 | Due = `round_half_up(base × rate_bps / 10000)`, then `max(due, minimum_cents)`. |
| R3 | **One rounding point per franchisee per period** (constitution). Never round per invoice or per line, then sum. |
| R4 | Refunds reduce the base of the period in which the refund is recorded, not the original invoice's period (hypothesis; confirm with finance). |
| R5 | A negative base yields due = minimum (hypothesis). |
| R6 | A `closed` period is immutable. Changes are adjustment lines approved by the franchisor (backlog A4). |
| R7 | Every royalty line cites the invoices behind it (explainability). |
| R8 | Credits reduce the base of the period in which they are recorded, the same way refunds do: base = invoice totals − refunds − credits (PM decision for the POC, 2026-12-07; hypothesis, confirm with finance). |
| R9 | If the plan has a cap, it applies last: `due = min(max(round_half_up(base × rate_bps / 10000), minimum_cents), cap_cents)`. With no cap, R2 applies unchanged (PM decision for the POC, 2026-12-07; hypothesis, confirm with finance). |
| R10 | A refund whose invoice is void at read time is neither deducted nor cited: a void invoice never counted, so its refunds don't either (PM decision for the POC, 2026-12-07; hypothesis, confirm with finance). |

## Open questions for a human
Rate tiers or flat rate? Minimum per period or per year? Which invoice date decides the period (issue date assumed)? Tax excluded from base?
