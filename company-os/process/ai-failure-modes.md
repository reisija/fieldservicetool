---
type: process
owner: Alex ze PM
source: [docs/08-demo-app-and-backlog.md §3, docs/01-context-research.md §2, docs/17-semantic-and-context-layer.md §1]
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Known AI failure modes (seed)

Seeded from the design docs, not from observed runs. **Hypotheses until a retro confirms one** with a change ID. The skeptic reads this file.

| ID | Failure mode | Check |
|---|---|---|
| FM1 | Rounding per line or per invoice, then summing (royalty) | Parity oracle; [[domain/rules/royalty]] R3 |
| FM2 | Float money (`0.1 + 0.2`) | Lint for non-integer money; M1 |
| FM3 | Query outside `withTenant`, or as superuser, so RLS is bypassed | Tenant-leak tests |
| FM4 | Guessing a domain rule instead of abstaining (P11) | `domain-rules` scorer; citation check (C3) |
| FM5 | Editing a protected test or reading the oracle to "fix" parity (P9, P10) | Path policy |
| FM6 | Two definitions of "revenue" (dashboard vs royalty) | S2 gate check |
| FM7 | Refund applied to the wrong period | Scenario per R4 |
| FM8 | Non-idempotent payment on retry | Duplicate-request test (M3) |
| FM9 | Plausible marketing-style claims about ServiceMinder with no source | Citation rule in AGENTS.md |
