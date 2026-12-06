---
type: job-map
id: job.franchisor.see-network-performance
persona: franchisor
owner: Alex ze PM
source:
  - https://getserviceminder.com/use-cases/franchisors
  - https://getserviceminder.com/platform/reporting
  - https://getserviceminder.com/use-cases/franchisees
  - https://getserviceminder.com/why-you-need-a-franchise-focused-ecosystem-the-structural-differences-between-franchise-and-enterprise/
  - company-os/semantic/metrics.yaml
  - company-os/domain/rules/tenancy.md
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Job map: franchisor sees network performance

**Synthetic job map. A hypothesis, never evidence (Q-F2).** Ulwick-style structure, no interviews, no importance or satisfaction data (doc 19, Opportunity Score is disabled). Persona: [[franchisor]].

**Job statement:** see how every location is performing on the same definitions, so outliers get help early.

**Demo coverage:** backlog A6 (network rollup dashboard) and A5 (territories and lead routing), doc 08 §3.

## Job steps

| Step | What the franchisor does (hypothesis) | Grounding |
|---|---|---|
| Define | Choose the metrics and period to compare (revenue, jobs, conversion, average ticket) | Franchisor metrics and benchmarks: /platform/reporting |
| Locate | Pull the numbers for every location in the brand, and only that brand | Network dashboard: /use-cases/franchisors; [[domain/rules/tenancy]] |
| Prepare | Make sure every location's numbers use the same definitions | Parts must agree on "what counts as a location": /why-you-need-a-franchise-focused-ecosystem… |
| Confirm | Check that the dashboard agrees with the royalty statement for the same period | Persona distrust trigger in [[franchisor]]; doc 17 S2 |
| Execute | Compare locations side by side and flag outliers | Outlier flagging: /use-cases/franchisors |
| Monitor | Track the flagged locations and unrouted leads over the following weeks | "No lead falls through the gap": /use-cases/franchisees; tenancy T6 (unrouted leads are franchisor-only) |
| Modify | Change the comparison (period, dimension, peer group) when a flag looks wrong | hypothesis |
| Conclude | Act through enablement: share a playbook or coach the owner, since HQ can't mandate | /why-you-need-a-franchise-focused-ecosystem… |

## Desired outcomes

| ID | Desired outcome (hypothesis) | Step | Metric |
|---|---|---|---|
| job.franchisor.see-network-performance.o1 | Minimize the likelihood that a dashboard revenue figure disagrees with the royalty base for the same location and period | Confirm | `m.invoiced_revenue`, `m.royalty_base` (S2 consistency check) |
| job.franchisor.see-network-performance.o2 | Minimize the likelihood of comparing locations whose averages were computed differently | Prepare | `m.average_ticket` (recomputed from numerator and denominator) |
| job.franchisor.see-network-performance.o3 | Minimize the time it takes to spot a location that is underperforming its peers | Execute | metric: none yet |
| job.franchisor.see-network-performance.o4 | Minimize the number of leads that reach no location | Monitor | `m.lead_unrouted_rate` |
| job.franchisor.see-network-performance.o5 | Minimize the likelihood of counting an inactive location as part of the network average | Prepare | `m.active_locations` (its threshold is itself a hypothesis) |

## How this is used
Referenced from an intent's `job` field. Outcomes with a semantic ID are measured at G5 (doc 11 §3.1).

URLs above are paths on https://getserviceminder.com.
