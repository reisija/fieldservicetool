---
type: nfr
owner: Alex ze PM
source:
  - docs/02-product-spec.md (NFR-1..NFR-7)
  - docs/08-demo-app-and-backlog.md §3
  - https://getserviceminder.com/platform/mobile-app
  - https://getserviceminder.com/platform/reporting
  - https://getserviceminder.com/platform/pay
  - https://getserviceminder.com/privacy
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# NFR baseline (demo app)

These are the default budgets the performance/NFR seat applies when a spec says nothing. **All numbers are hypotheses** picked for a local demo on a laptop. None of them come from ServiceMinder. A spec may tighten a budget. Loosening one needs a G2 decision. The policy packs in `company-os/policies/` (privacy, security, accessibility, performance, resilience) reference the section anchors below.

## Latency budgets (p95 per endpoint class) {#latency}
| Endpoint class | p95 budget | Note |
|---|---|---|
| Single-resource read (GET one job, invoice, lead) | ≤ 100 ms | Local PGlite |
| Single-resource write (create job, issue invoice, record payment) | ≤ 200 ms | Includes the audit write |
| List / search (one tenant, paged ≤ 100 rows) | ≤ 300 ms | |
| Lead routing decision | ≤ 100 ms | A5 |
| Royalty calc, one franchisee-period | ≤ 500 ms | A3 |
| Royalty close, whole network | ≤ 30 s (batch, not interactive) | A4 |
| Network rollup query (50 locations × 24 months) | ≤ 1 s | The site promises "real-time" rollups (https://getserviceminder.com/platform/reporting). The scale is a guess. |
| `/health` | ≤ 50 ms | |

## RPO and RTO targets {#rpo-rto}
**Hypothesis.** The public site states no targets.
| Data class | RPO | RTO |
|---|---|---|
| Money data (invoices, payments, refunds, royalty periods and lines) | ≤ 5 min (hypothesis) | ≤ 1 h (hypothesis) |
| Other tenant data (leads, jobs, contacts, territories, templates) | ≤ 1 h (hypothesis) | ≤ 4 h (hypothesis) |
| Analytics events | ≤ 24 h (hypothesis) | ≤ 24 h (hypothesis) |

The local demo can't meet these. They are the targets a production design must address.

## Backup frequency {#backup}
**Hypothesis.** The site gives no backup schedule. Its privacy page only says data "is stored on secure servers" (https://getserviceminder.com/privacy).
- Continuous WAL / point-in-time recovery for money data, plus a full snapshot daily.
- Retain daily snapshots for 35 days and monthly snapshots for 7 years, because financial records are kept: the privacy page says client data "will be retained for financial record keeping purposes" (https://getserviceminder.com/privacy). The 7-year figure is a hypothesis.
- A restore test (drill) runs monthly (hypothesis), so ops readiness at R1 always has a drill from the last 30 days (`resilience.ops-readiness`, doc 15 §10.3).
- Demo: the PGlite data dir is copied per test run. There are no real backups.

## Accessibility target {#accessibility}
- **WCAG 2.2 AA** for the demo-app pages and the control plane. This is our target, not a claim the site makes.
- Styling follows the pinned design system tokens: `DESIGN.md` (control plane) and `demo-app/DESIGN.md` plus brand overlays (demo app). Overlays are checked for AA contrast (`accessibility.overlay`).

## Privacy jurisdictions in scope {#privacy}
| Jurisdiction | In scope? | Public site support |
|---|---|---|
| GDPR (EU/UK) | Yes (hypothesis) | Not mentioned. The privacy page cites only the UK Data Protection Act 1998 (https://getserviceminder.com/privacy). |
| PIPEDA (Canada) | Yes (hypothesis) | Not mentioned on https://getserviceminder.com/privacy |
| CCPA/CPRA (California) | Yes (hypothesis) | Not mentioned on https://getserviceminder.com/privacy |
| Quebec Law 25 | Yes (hypothesis) | Not mentioned on https://getserviceminder.com/privacy |

The privacy page offers a "Right To delete", limited by keeping financial records (https://getserviceminder.com/privacy). The demo holds only synthetic personal data (see [[CONSTRAINTS]] C-D1).

## Other baselines
| Area | Baseline | Why |
|---|---|---|
| Tenancy | 100% of endpoints covered by tenant-leak tests; 0 leaks | constitution; A1 |
| Parity | 100% of `legacy/` fixtures match | A3 |
| Idempotency | Payment and job-complete writes are idempotent on a client key | Offline field use: https://getserviceminder.com/platform/mobile-app |
| Audit | 100% of money writes have an audit entry with actor, tenant, before/after | constitution |
| Payments | No card data stored. The real product is PCI-compliant (https://getserviceminder.com/platform/pay). The demo records payments only. | [[domain/money]] M6 |
| Observability | Every spec declares its events in [[analytics/event-taxonomy]] form | doc 01 §1 |
