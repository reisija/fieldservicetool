---
type: job-map
id: job.franchisee-owner.get-paid
persona: franchisee-owner
owner: Alex ze PM
source:
  - https://getserviceminder.com/use-cases/franchisees
  - https://getserviceminder.com/platform/pay
  - https://getserviceminder.com/platform/reporting
  - company-os/domain/money.md
  - company-os/domain/rules/royalty.md
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Job map: franchisee owner gets paid for a completed job

**Synthetic job map. A hypothesis, never evidence (Q-F2).** Ulwick-style structure, no interviews, no importance or satisfaction data (doc 19, Opportunity Score is disabled). Persona: [[franchisee-owner]].

**Job statement:** turn a completed job into money received, without manual reconciliation.

**Demo coverage:** backlog A2 (jobs and invoices), doc 08 §3. The demo records payments and never processes them ([[domain/money]] M6).

## Job steps

| Step | What the owner does (hypothesis) | Grounding |
|---|---|---|
| Define | Know what the customer agreed to pay for the job | Proposals and quotes: /use-cases/franchisees (out of scope in the demo, see [[strategy/non-goals]]) |
| Locate | Find the completed jobs that are not invoiced yet | Invoices from completed jobs: /platform/pay |
| Prepare | Check the invoice total against the job (integer cents, no tax in the demo) | M1, M8 in [[domain/money]] |
| Confirm | Issue the invoice to the customer | M2 (`draft → issued`) |
| Execute | Record the payment (card, ACH, wallet, deposit) | Payment methods: /platform/pay; M3, M5 |
| Monitor | Watch for unpaid invoices and partial payments | Auto-matching payments to invoices: /platform/pay |
| Modify | Void a wrong invoice or record a refund | M2 (`issued → void`); R4 in [[domain/rules/royalty]] |
| Conclude | See the payment reflected in revenue and in the royalty base | Revenue trends: /platform/reporting; R1 |

## Desired outcomes

| ID | Desired outcome (hypothesis) | Step | Metric |
|---|---|---|---|
| job.franchisee-owner.get-paid.o1 | Minimize the time it takes to issue an invoice after a job is completed | Locate | metric: none yet |
| job.franchisee-owner.get-paid.o2 | Minimize the likelihood that a payment is recorded twice when a device retries | Execute | metric: none yet (M3 is enforced by tests, not measured) |
| job.franchisee-owner.get-paid.o3 | Minimize the time it takes to match a payment to its invoice | Monitor | metric: none yet |
| job.franchisee-owner.get-paid.o4 | Minimize the likelihood that a refund lands in the wrong royalty period | Modify | `m.royalty_base` (R4 is a hypothesis) |
| job.franchisee-owner.get-paid.o5 | Minimize the likelihood that invoiced revenue disagrees with what the owner sees in reports | Conclude | `m.invoiced_revenue` |

## How this is used
Referenced from an intent's `job` field. Outcomes with a semantic ID are measured at G5 (doc 11 §3.1).

URLs above are paths on https://getserviceminder.com.
