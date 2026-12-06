---
type: strategy
owner: Alex ze PM
source: [docs/08-demo-app-and-backlog.md §3, https://getserviceminder.com/platform/overview]
reviewBy: 2027-03-01
status: draft
confidence: inferred
---
# Non-goals (demo app)

The real product has these modules (https://getserviceminder.com/platform/overview). The demo deliberately does **not** build them. An intent that needs one is out of scope unless the PM changes this file through a change.

| Non-goal | Why |
|---|---|
| CRM, contact history, proposals, e-signatures | Not needed to exercise tenancy or money logic |
| Campaigns, two-way texting, review requests | Messaging, no money or tenancy risk |
| Fleet routing, GeoZone scheduling, telematics | Optimisation problem outside the factory showcase |
| Native mobile app, offline sync | Demo web is static HTML (doc 08 §1) |
| Real payment processing, card data, PCI scope | Payments are recorded, never processed (see [[domain/money]]) |
| ACH royalty collection; tax on royalties | Out of scope in the A3 intent (doc 08 §4) |
| Third-party integrations (accounting, call tracking) | Adapters are stubs only |
| Real customer data of any kind | Synthetic fixtures only |
