---
type: job-map
id: job.franchisor.close-royalty-period
persona: franchisor
owner: Alex ze PM
source:
  - https://getserviceminder.com/use-cases/franchisors
  - https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/
  - https://getserviceminder.com/why-you-need-a-franchise-focused-ecosystem-the-structural-differences-between-franchise-and-enterprise/
  - company-os/domain/rules/royalty.md
  - company-os/semantic/metrics.yaml
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Job map: franchisor closes a royalty period

**Synthetic job map. A hypothesis, never evidence (Q-F2).** The structure follows Ulwick's Outcome-Driven Innovation (job steps plus desired-outcome statements). No interviews stand behind it, and no importance or satisfaction numbers exist yet (doc 19, Opportunity Score is disabled). Persona: [[franchisor]].

**Job statement:** close a royalty period so that every location owes the right amount and every line can be explained.

**Demo coverage:** backlog A3 (royalty calculation with parity) and A4 (period close and invoice locking), doc 08 §3.

## Job steps

| Step | What the franchisor does (hypothesis) | Grounding |
|---|---|---|
| Define | Decide which period closes and which royalty plan (rate, minimum) applies to each location | Contractual minimums: question 4 on /10-questions…; rules R2 in [[domain/rules/royalty]] |
| Locate | Gather the recorded invoices and refunds for every location in the period | "Royalties from recorded work": /use-cases/franchisors; R1, R4 |
| Prepare | Check that no location still has draft or disputed invoices that belong in the period | inferred from R1 (only `issued` or `paid` count) |
| Confirm | Review the computed royalty per location before it becomes binding | Royalty numbers carry legal weight via Item 19: /why-you-need-a-franchise-focused-ecosystem… |
| Execute | Close the period, so the royalty lines are fixed | R6 (a closed period is immutable) |
| Monitor | Watch for locations that dispute a line, or for late invoices after close | hypothesis |
| Modify | Approve an adjustment line instead of editing a closed period | R6, backlog A4 |
| Conclude | Send each location its statement and hand the totals to finance | "End the spreadsheet madness": /use-cases/franchisors |

## Desired outcomes

Each statement follows "direction + metric + object of control + clarifier". The **Metric** column names a semantic ID from `company-os/semantic/metrics.yaml` where one fits. Otherwise it reads `metric: none yet`, and a new metric needs its own change (doc 17 S1).

| ID | Desired outcome (hypothesis) | Step | Metric |
|---|---|---|---|
| job.franchisor.close-royalty-period.o1 | Minimize the likelihood that a location's royalty due differs from the amount computed from its recorded invoices | Confirm | `m.royalty_due` (checked against the parity oracle; a mismatch-rate metric is not defined yet) |
| job.franchisor.close-royalty-period.o2 | Minimize the time it takes to produce the royalty figures for all locations once the period ends | Locate | metric: none yet |
| job.franchisor.close-royalty-period.o3 | Minimize the likelihood that a royalty line can't be traced back to the invoices behind it | Confirm | `m.royalty_base` (R7 explainability; traceability is checked, not measured) |
| job.franchisor.close-royalty-period.o4 | Minimize the likelihood that an invoice changes after its period has closed | Execute | metric: none yet |
| job.franchisor.close-royalty-period.o5 | Minimize the time it takes to resolve a location's dispute over a royalty line | Modify | metric: none yet |

## How this is used
- An intent can reference this map in its `job` field and list the outcomes it targets in `desiredOutcomes[]` (`templates/intent.md`). The PM seat grounds its framing in the map (doc 10 §2).
- After release, an outcome with a semantic ID is measured in the post-release assessment at G5 (doc 11 §3.1). An outcome with `metric: none yet` is reported as not measured.

URLs above are paths on https://getserviceminder.com.
