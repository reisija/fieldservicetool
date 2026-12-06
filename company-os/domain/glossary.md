---
type: glossary
owner: Alex ze PM
source:
  - https://getserviceminder.com/platform/overview
  - https://getserviceminder.com/platform/fleet-routing
  - https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/
  - https://getserviceminder.com/why-you-need-a-franchise-focused-ecosystem-the-structural-differences-between-franchise-and-enterprise/
  - docs/08-demo-app-and-backlog.md §2
  - docs/GLOSSARY.md
reviewBy: 2027-03-01
status: draft
confidence: inferred
---
# Domain glossary

Definitions are for the demo app. `semantic` links a term to `semantic/entities.yaml` or `metrics.yaml`. Source key: FE = /why-you-need-a-franchise-focused-ecosystem…, TQ = /10-questions-to-evaluate…, OV = /platform/overview (all on https://getserviceminder.com).

| Term | Definition | Synonyms | Semantic ID | Source |
|---|---|---|---|---|
| Portfolio | Top tier: an owner of one or more franchise brands | holding, platform | `e.portfolio` | FE, TQ |
| Franchisor | A brand that licenses locations; sets royalty plans, territories, templates | brand, HQ | `e.franchisor` | FE |
| Franchisee | An independently owned location licensed by a franchisor | location, unit | `e.franchisee` | FE, OV |
| Multi-unit owner | One owner holding several franchisees; still separate tenants per location (inferred) | | n/a | TQ q10 |
| Territory | A contracted exclusivity right, not a sales region; a set of postal codes linked to a contract | | `e.territory` | FE, TQ q5 |
| GeoZone | ServiceMinder's term for territory-based map zones used in scheduling and routing. Not modelled in the demo | | n/a | OV, /platform/fleet-routing |
| Lead | An inbound request for service, routed by postal code to the owning franchisee | | `e.lead` | OV |
| Contact | The end customer record (person or business) | customer, client | `e.contact` | OV, /platform/integrations |
| Job | A unit of work performed by a franchisee for a contact | appointment, work order (field) | `e.job` | OV |
| Invoice | The bill for one job; integer cents | | `e.invoice` | /platform/pay |
| Payment | Money received against an invoice | | `e.payment` | /platform/pay |
| Refund | Money returned against a paid invoice; reduces the royalty base (inferred) | credit | `e.refund` | doc 08 §3 A3 |
| Deposit | A payment taken before the job is done | | `e.payment` (kind=deposit) | OV, /platform/pay |
| Royalty | Fee a franchisee owes the franchisor, computed from recorded work | | `m.royalty_due` | TQ q4 |
| Royalty plan | The franchisor's rate and contractual minimum | | `e.royalty_plan` | TQ q4 ("contractual minimums") |
| Royalty period | A franchisee's billing window for royalties; `open` or `closed` | | `e.royalty_period` | doc 08 §2 |
| Royalty base | Revenue eligible for royalty in a period | | `m.royalty_base` | doc 17 §3 |
| Royalty line | One explainable line on a royalty statement | | `e.royalty_line` | doc 08 §2 |
| Rollup | A network-level aggregate across locations | roll-up | metrics in `metrics.yaml` | /platform/reporting |
| Brand template | A franchisor-defined quote or follow-up template pushed to locations | | `e.brand_template` | TQ q3, /use-cases/franchisors |
| Item 19 | A disclosure-document item that the site cites as why royalty numbers carry legal weight. (Its meaning as the FDD financial-performance item is general knowledge, not from the site.) | | n/a | FE, TQ q4 |
| Active location | See `m.active_locations` | | `m.active_locations` | inferred |
