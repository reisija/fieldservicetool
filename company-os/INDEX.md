---
type: index
owner: Alex ze PM
source: [docs/10-company-os.md §1, docs/10-company-os.md §4, docs/17-semantic-and-context-layer.md]
reviewBy: 2027-03-01
status: draft
confidence: sourced
---
# Company OS index

Proposal demo, not affiliated with ServiceMinder. Every file has `owner`, `source`, `reviewBy`, `status`, `confidence`.

**Confidence values** (added for this seed; doc 10 doesn't define them):
- `sourced`: every claim cites a public URL or a repo doc.
- `inferred`: reasoned from sourced facts; not stated anywhere.
- `hypothesis`: a guess to test. Never counted as evidence (Q-F2).

Agents don't read this whole vault. They get a per-seat pack from [[context/packs.yaml]] (doc 17 §4).

| Area | Files |
|---|---|
| Principles | [[constitution]] (immutable), [[PRODUCT]], [[CONSTRAINTS]], [[nfr-baseline]] |
| Strategy | [[strategy/vision]], [[strategy/non-goals]] |
| Customers | `customers/personas/`: [[franchisor]], [[franchisee-owner]], [[office-staff]], [[technician]], [[end-customer]] (all hypotheses) |
| Jobs | `customers/jobs/` (job maps, doc 10 §2.1): [[franchisor-close-royalty-period]], [[franchisor-see-network-performance]], [[franchisee-owner-get-paid]], [[office-staff-schedule-and-dispatch]], [[technician-complete-job-on-site]] (all hypotheses) |
| Org | `org/` (doc 10 §2.2): [[org/ORG]] (org chart, gate owners, twin consent) and `org/people.json` (the engine's data). 9 of 10 people are synthetic. |
| Brands | `brands/` (brand overlays for the demo app, doc 08 §1.1): [[sample-brand.design]] (synthetic) |
| Domain | [[domain/glossary]], [[domain/rules/royalty]], [[domain/rules/tenancy]], [[domain/money]], [[domain/api-conventions]] (API rules `api.*`, sourced from the A1 code) |
| Semantic layer | `semantic/metrics.yaml`, `semantic/entities.yaml`, `semantic/dimensions.yaml` |
| Analytics | [[analytics/event-taxonomy]] |
| Policies | [[policies/privacy]] (includes the digital-twin rules), [[policies/security]], [[policies/accessibility]], [[policies/performance]], [[policies/resilience]] |
| Process | [[process/dor]], [[process/dod]], [[process/ai-failure-modes]] |
| Decisions | `decisions/` (empty; see [[decisions/README]]) |
| Context layer | `context/packs.yaml` (static broker manifest) |
