---
type: rule
critical: true
applies-to: [tenancy]
owner: Alex ze PM
source:
  - https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/
  - https://getserviceminder.com/why-you-need-a-franchise-focused-ecosystem-the-structural-differences-between-franchise-and-enterprise/
  - company-os/constitution.md
  - docs/01-context-research.md §1
reviewBy: 2027-03-01
status: draft
confidence: inferred
---
# Rule: tenancy and visibility

## Sourced principles
- Three tiers: portfolio, franchisor, franchisee (https://getserviceminder.com/why-you-need-a-franchise-focused-ecosystem-the-structural-differences-between-franchise-and-enterprise/).
- "Permissions that inherit down from brand to location, with one franchisee's data never visible to another" (question 2, https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/).
- Royalties move money between separate businesses (FE URL above).

## Demo rules (inferred)
| ID | Rule |
|---|---|
| T1 | Every row has a `franchisee_id` or `franchisor_id` tenant key. RLS is enabled and forced on every table (constitution). |
| T2 | A franchisee user reads and writes only its own franchisee's rows. |
| T3 | A franchisor user reads all rows of its franchisees; writes only brand-level rows (plans, territories, templates) and adjustment approvals. |
| T4 | A portfolio user reads aggregates across its franchisors; no row-level contact data (hypothesis). |
| T5 | Contacts and leads belong to one franchisee. A lead becomes visible to a franchisee only once routed to it. |
| T6 | An unrouted lead is visible to the franchisor only. |
| T7 | Every endpoint has a tenant-leak test (doc 08 §3 A1). |
