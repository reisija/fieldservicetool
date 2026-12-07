# 08. Demo app and backlog

## 1. Demo app: "Mini franchise ops"

A deliberately small franchise-operations app that is grown **only through the factories**. It exists so the factories have a real codebase with real constraints to work against.

| Aspect | Choice |
|---|---|
| API | REST, JSON, Node (`node:http` or a tiny router), OpenAPI document kept by the factory |
| DB | PGlite (embedded Postgres), with SQL migrations and **row-level security** |
| Web | Static HTML and JS pages per feature, no build step, styled from `demo-app/DESIGN.md` plus the tenant's brand overlay (§1.1) |
| Tests | `node --test`: unit, API, tenant-leak, and parity suites |
| Gate commands | `npm run check` = lint + tests + parity + tenancy + secret scan |

### Seed (built by hand in Phase 0, before any factory run)
- Server skeleton, `/health`, DB bootstrap, migration runner, an empty test suite, and gate scripts.
- `legacy/`: the **parity oracle**. Fixtures that represent the "current system" behavior for money logic (royalty amounts per location and period, rounding, refunds). They are written by hand and are never edited by agents. Policy P2 protects this path.

### 1.1 Product UI: design system and brand overlays

The demo app has its own design system, separate from the control plane's `DESIGN.md` (doc 07).

| Layer | File | Who changes it | What it may set |
|---|---|---|---|
| Base design system | [demo-app/DESIGN.md](../demo-app/DESIGN.md) | a `ui` change, reviewed by the UX seat; bumps `version` | every token and component |
| Brand overlay, one per franchisor | `company-os/brands/<franchisor>.design.md` (example: `sample-brand.design.md`, synthetic) | a `ui` change, reviewed by the UX seat | **color and typography tokens only**: the `--color-brand-*` and `--font-*` tokens that the base lists as `overridable` |

- **Per-tenant resolution.** On each request the app resolves the tokens for the acting tenant: base tokens, then the overlay of the tenant's franchisor. A franchisee inherits its franchisor's overlay. State colors (paid, overdue, void) never change per brand.
- **Deterministic check.** `accessibility.overlay` (company-os/policies/accessibility.md) runs in `verify` for every `ui` change and every change that touches an overlay. It fails when an overlay sets a token outside the overridable set, or when any resulting text pair falls below WCAG AA in either theme (doc 12 §9).
- **Versioning.** A change pins `templates.design-demo-app` (for example `demo-app/DESIGN.md@1`). Each overlay names the base version it `extends` (doc 06 §4.1).
- **Backlog A7.** Brand templates pushed to locations (item 7) build on the overlays. An overlay is the brand's visual standard, and quote and follow-up templates are its content standard. Both propagate from franchisor to franchisee under the same versioning, and both must handle a location that has overridden a template.

## 2. Domain model (target, after the backlog)

```mermaid
erDiagram
    PORTFOLIO ||--o{ FRANCHISOR : "owns (brand)"
    FRANCHISOR ||--o{ FRANCHISEE : "licenses (location)"
    FRANCHISEE ||--o{ JOB : performs
    JOB ||--|| INVOICE : "billed by"
    INVOICE ||--o{ PAYMENT : "settled by"
    FRANCHISOR ||--o{ TERRITORY : defines
    FRANCHISEE ||--o{ TERRITORY : "holds (exclusive)"
    FRANCHISOR ||--o{ ROYALTY_PLAN : sets
    FRANCHISEE ||--o{ ROYALTY_PERIOD : has
    ROYALTY_PERIOD ||--o{ ROYALTY_LINE : contains
    FRANCHISOR ||--o{ BRAND_TEMPLATE : defines
    BRAND_TEMPLATE }o--o{ FRANCHISEE : "pushed to"
    LEAD }o--|| TERRITORY : "routed by postal code"
    FEATURE_FLAG }o--o{ FRANCHISEE : "targets (or franchisor, portfolio)"

    TERRITORY {
        string contract_id "contract-linked"
        string postal_codes "postal code set"
    }
    ROYALTY_PERIOD {
        string status "open or closed"
    }
    FEATURE_FLAG {
        string flag_key "registered, owner and expiry"
        string targeting "portfolio, franchisor, franchisee"
        int percent "hash of flag key and location id"
        string variants "experiment arms (doc 12 §10.3)"
    }
```

## 3. Backlog (ordered by dependency)

Each item is an intent file under `backlog/` that has not yet been submitted. The labels and profile below are the PM's initial suggestion. Triage may propose changes, and G1 confirms them.

| # | Intent | ServiceMinder challenge | Labels | Profile | Key NFRs the council must address |
|---|---|---|---|---|---|
| 0 | **App shell and status page**: `GET /` serves one static HTML page (no build step) styled from `demo-app/DESIGN.md` tokens, with the app name, a live status badge fed by `GET /health`, and an empty nav that later items add links to | A visible first screen to grow features onto | `ui` | fast | Design tokens only (no hard-coded hex), light and dark, works at 360px, `lang` and a `main` landmark, static part works without JS |
| 1 | **Tenant hierarchy and isolation**: portfolio → franchisor → franchisee, roles that flow down, RLS on every table | Three-tier ownership; tenancy is non-negotiable | `tenancy` | thorough | Leak tests on every endpoint, policy on every query, performance of RLS joins |
| 2 | **Jobs and invoices per location**: create and complete a job, issue an invoice, record a payment | Unit-level transactions; integrated payments | `money`, `tenancy` | standard | Integer money (cents), idempotent payment recording, audit trail |
| 3 | **Royalty calculation with parity**: compute royalties per period from recorded invoices, and match the legacy oracle exactly | Royalties from recorded work, not self-reported; rewrite parity | `money` | thorough | Rounding rules, refunds and credits, parity on 100% of fixtures, explainable line items |
| 4 | **Royalty period close and invoice locking**: a closed period locks its invoices, and adjustments need franchisor approval | Legal weight of royalty numbers | `money`, `tenancy` | standard | Immutability, adjustment audit, concurrency (an edit racing a close) |
| 5 | **Territories and lead routing**: territories as contract-linked postal-code sets, with leads routed to the owning location | Territory as exclusivity right; postal-code routing in their API | `tenancy` | standard | Overlap validation, unassigned-lead fallback, routing latency |
| 6 | **Network rollup dashboard**: revenue, jobs, and conversion by location, plus benchmarking and an outlier flag | Network visibility | n/a | standard | Query performance on rollups, consistent metric definitions, visible only to the franchisor |
| 7 | **Brand templates pushed to locations**: franchisor-defined quote and follow-up templates, and the brand overlay (§1.1), propagate to all franchisees | Brand consistency; repeatable onboarding | `tenancy`, `ui` | fast | Versioning, behavior when a location has overridden a template, overlay contrast (`accessibility.overlay`) |
| 8 | **Fix the intermittent database startup hang**: `openDb()` sometimes never resolves under the test runner, so a test file hangs until the gate timeout. Keep the event loop alive until PGlite is ready, plus a 20-run startup regression test | A reliable gate. Every gate run hits this, and A1 lost a build loop to it | n/a | fast | No change to `openDb()` callers, no edits to protected test paths, `npm run check` finishes with no timeouts on 5 consecutive runs |
| 9 | **Location contact details**: optional phone and postal address on a franchisee, readable only inside its tenant tree | Locations the network can reach; contact data for lead routing (item 5) and quotes (item 7) | `pii`, `data-migration`, `tenancy` | standard | Leak tests, a class tag and lawful basis per column (`company-os/policies/privacy.md`), no PII in logs, a migration that applies and rolls back on A1 data |
| 10 | **Locations page**: a `/locations` page where the acting franchisor lists its locations, adds one, and sets or clears a location's phone and address, through the existing tenant-scoped API only. The A0 nav gets its first link | The first screen a person can click; a tenant-scoped page that later features copy | `ui`, `tenancy`, `pii` | standard | No other tenant's data in the DOM after switching tenant, contact values never in logs, URLs or events, `demo-app/DESIGN.md` tokens, works at 360px, labelled forms with loading, empty and error states |

Items 0–3 and 8 are the **must-ship** set for the submission. Items 4–7 and 9 are stretch goals.

**Status (2026-12-07):** items 0, 1, 2, 8, 9 and 10 are **done** (accepted at G4 and merged through the factory, [IMPLEMENTATION-STATUS](IMPLEMENTATION-STATUS.md) §2). Item 3 is **in progress** (`work/A3-royalty-parity/`). Items 4–7 are designed.

Item 10 was appended on 2026-12-07, when the PM set the first version as A10, A2 and A3. It is not in the original must-ship set. Its intent is `backlog/A10-locations-page.md`. Item 2 ran as change `A2-jobs-invoices-r2`: the first change, `A2-jobs-invoices`, was rejected at G1 because its snapshot held a stale bullet, and was recreated from the fixed intent with `new --id`.

Item 0 is a cheap warm-up that was added after item 1 was already in flight. It shows the whole loop on a small, visible change, so it runs right after item 1 is accepted and its base includes the tenant model (doc 18 §4). Later items add their links to its nav: jobs (item 2), the dashboard (item 6), and the brand overlay (item 7).

Item 8 was added after A1's gate runs. The hang it fixes stalls every gate run, so it is must-ship and runs before item 0 (doc 18 §4). Its intent is `backlog/A8-db-startup-hang.md`.

Item 9 was the first intent drafted with the `/new-intent` skill (`.claude/skills/new-intent/`). It is a stretch item, done on 2026-12-07 (`work/A9-location-contact/`). Labels don't add seats yet (P23 is deferred, [DEFERRED](DEFERRED.md)), so the intent adds the privacy seat through `overrides`.

Item 3 is the showcase. It exercises the money-correctness seat, the parity gate, and the "plausible but wrong" failure mode. A typical agent bug is rounding per line instead of per period, and the oracle catches it.

## 4. Intent example (backlog item 3, abridged)

```markdown
---
template: intent@1
profile: thorough
labels: [money]
---
# Royalty calculation from recorded work
## Problem
Franchisors rebuild royalty spreadsheets every period from self-reported numbers; revenue leaks
and numbers carry legal weight (Item 19). Royalties must be computed from invoices recorded in-system.
## Who is affected
Franchisor finance, franchisee owners.
## Evidence
Blog "10 Questions…" §4; legacy oracle fixtures in demo-app/legacy/.
## Constraints
Must match legacy oracle on 100% of fixtures. Money as integer cents.
## Out of scope
Collection via ACH; tax on royalties.
```
