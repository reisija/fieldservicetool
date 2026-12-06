---
type: domain
critical: true
applies-to: [money, invoicing, payments, royalty]
owner: Alex ze PM
source:
  - https://getserviceminder.com/platform/pay
  - https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/
  - company-os/constitution.md
  - docs/08-demo-app-and-backlog.md §3
reviewBy: 2027-03-01
status: draft
confidence: inferred
---
# Money-touching workflows

## What the real product does (sourced, https://getserviceminder.com/platform/pay)
- Invoices are generated from completed jobs with services and pricing pre-filled.
- Payments are matched to invoices automatically and show in reporting.
- Methods: ACH, credit cards, Apple Pay, Google Pay, Scan to Pay. Deposits supported. Surcharging available. PCI-compliant.
- Payments are tied to jobs, invoices, and royalty reporting (question 7, https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/).

## Demo rules (inferred)
| ID | Rule |
|---|---|
| M1 | Integer cents everywhere. No floats in storage, API, or tests. |
| M2 | Invoice lifecycle: `draft → issued → paid` or `issued → void`. One invoice per job (doc 08 §2). |
| M3 | Payment recording is idempotent on a client-supplied key (offline retries). |
| M4 | Sum of payments may not exceed invoice total; overpayment is rejected (hypothesis). |
| M5 | A deposit is a payment with `kind=deposit` taken before the job completes. |
| M6 | The demo records payments only. It never processes cards or stores card data. |
| M7 | Every change to money data writes an audit entry (constitution). |
| M8 | Surcharges and tax are out of scope; invoice totals exclude them (hypothesis). |

## Edge cases the money-correctness seat checks
Refund after period close; partial payments; void after payment; an edit racing a period close (A4); rounding per line instead of per period (see [[rules/royalty]] R3).
