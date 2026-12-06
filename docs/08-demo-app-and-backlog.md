# 08. Demo app and backlog

## 1. Demo app: "Mini franchise ops"

A deliberately small franchise-operations app that is grown **only through the factories**. It exists so the factories have a real codebase with real constraints to work against.

| Aspect | Choice |
|---|---|
| API | REST, JSON, Node (`node:http` or a tiny router), OpenAPI document kept by the factory |
| DB | PGlite (embedded Postgres), with SQL migrations and **row-level security** |
| Web | Static HTML and JS pages per feature, no build step |
| Tests | `node --test`: unit, API, tenant-leak, and parity suites |
| Gate commands | `npm run check` = lint + tests + parity + tenancy + secret scan |

### Seed (built by hand in Phase 0, before any factory run)
- Server skeleton, `/health`, DB bootstrap, migration runner, an empty test suite, and gate scripts.
- `legacy/`: the **parity oracle**. Fixtures that represent the "current system" behavior for money logic (royalty amounts per location and period, rounding, refunds). They are written by hand and are never edited by agents. Policy P2 protects this path.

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
| 1 | **Tenant hierarchy and isolation**: portfolio → franchisor → franchisee, roles that flow down, RLS on every table | Three-tier ownership; tenancy is non-negotiable | `tenancy` | thorough | Leak tests on every endpoint, policy on every query, performance of RLS joins |
| 2 | **Jobs and invoices per location**: create and complete a job, issue an invoice, record a payment | Unit-level transactions; integrated payments | `money`, `tenancy` | standard | Integer money (cents), idempotent payment recording, audit trail |
| 3 | **Royalty calculation with parity**: compute royalties per period from recorded invoices, and match the legacy oracle exactly | Royalties from recorded work, not self-reported; rewrite parity | `money` | thorough | Rounding rules, refunds and credits, parity on 100% of fixtures, explainable line items |
| 4 | **Royalty period close and invoice locking**: a closed period locks its invoices, and adjustments need franchisor approval | Legal weight of royalty numbers | `money`, `tenancy` | standard | Immutability, adjustment audit, concurrency (an edit racing a close) |
| 5 | **Territories and lead routing**: territories as contract-linked postal-code sets, with leads routed to the owning location | Territory as exclusivity right; postal-code routing in their API | `tenancy` | standard | Overlap validation, unassigned-lead fallback, routing latency |
| 6 | **Network rollup dashboard**: revenue, jobs, and conversion by location, plus benchmarking and an outlier flag | Network visibility | n/a | standard | Query performance on rollups, consistent metric definitions, visible only to the franchisor |
| 7 | **Brand templates pushed to locations**: franchisor-defined quote and follow-up templates propagate to all franchisees | Brand consistency; repeatable onboarding | `tenancy` | fast | Versioning, behavior when a location has overridden a template |

Items 1–3 are the **must-ship** set for the submission. Items 4–7 are stretch goals.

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
