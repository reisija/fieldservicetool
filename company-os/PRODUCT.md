---
type: product
owner: Alex ze PM
source:
  - https://getserviceminder.com/
  - https://getserviceminder.com/platform/overview
  - https://getserviceminder.com/pricing
  - https://getserviceminder.com/about
  - https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/
  - docs/01-context-research.md
  - docs/08-demo-app-and-backlog.md
reviewBy: 2027-03-01
status: draft
confidence: sourced
---
# Product: Mini franchise ops (demo app)

A deliberately small franchise-operations API, modelled on public descriptions of franchise software. It is a proposal demo and is not affiliated with ServiceMinder.

- **Tenancy hierarchy:** portfolio → franchisor (brand) → franchisee (location). A franchisor sees its own franchisees. A franchisee sees only itself.
- **Users:** franchisor finance and ops staff, franchisee owners, office staff, technicians. End customers are affected but don't log in to the demo.
- **Core flows (target):** jobs and invoices per location, royalties computed from recorded invoices (not self-reported), territories and lead routing, network rollups.
- **Highest risks:** a tenant data leak, and money logic that is plausible but wrong (royalty rounding).

## The real product this demo is modelled on (public site, Dec 2026)

| Fact | Source |
|---|---|
| Operations platform for home and commercial service franchises | https://getserviceminder.com/ |
| Founded 2012; Plano, TX; founded by a franchisee | https://getserviceminder.com/about |
| 55+ active brands, 2,300+ franchisees/locations | https://getserviceminder.com/about, https://getserviceminder.com/platform/pay |
| Modules: lead management, operations/CRM, mobile app, payments ("ServiceMinder\|pay"), reporting ("Pulse KPI"), fleet routing, 50+ integrations | https://getserviceminder.com/platform/overview |
| Verticals: cleaning, commercial, handyman, landscaping, painting, pest control, remodeling, roofing, windows | https://getserviceminder.com/ |
| Public price: $369 per month per location, unlimited users; Pay, advanced reporting and fleet routing optimization priced separately | https://getserviceminder.com/pricing |
| Public REST API for leads, contacts, jobs, invoices, payments | https://getserviceminder.com/platform/integrations |
| Royalties "tied to actual jobs, invoices, and payments, with contractual minimums" | https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/ |

## Demo scope vs the real product (inferred)
The demo covers only tenancy, jobs/invoices/payments, royalties, territories and lead routing, rollups, and brand templates (doc 08 §3). It leaves out CRM, proposals, campaigns, fleet routing, the mobile app, and integrations. See [[strategy/non-goals]].
