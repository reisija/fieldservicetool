# Deferred items

One list of everything we chose **not** to build or decide yet, with the reason and what would make us revisit it. Anything deferred in another doc or in the code is listed here too (AGENTS.md rule). The owner doc stays the source of truth for the details. Stretch items are those that doc 18 §4 doesn't mark as must-ship.

_Last updated: 2026-12-07 (manual)._

## 1. K0 stubs (hand-built kernel, doc 18 §1)

K0 is the smallest kernel that can run one change through the CLI. These parts of the design are stubbed in code today.

| Item | Why deferred | Trigger to revisit | Owner doc | Backlog ID |
|---|---|---|---|---|
| P23 label-driven council seats are not wired. Labels `pii`, `security`, `ui`, and `perf` do not add the privacy, security, UX, or NFR seat; only the profile's `council.seats` run (`engine/orchestrator/stages.ts` `council()`). The privacy and security prompts exist but run only if a profile lists them. | K0 runs the profile's seat list as-is; label forcing belongs with the rest of the non-functional review | F17 lands, or the first change labelled `pii` or `security` reaches council. **Trigger met 2026-12-06:** A9 (`pii`) reached council. Its intent added the privacy seat by hand through `overrides`, so the item stays deferred to F17. | doc 12 §9, doc 05 §2, doc 04 §4 (P23) | F17 |
| No planner seat. Planning always writes a single slice, even when `planning.enabled` is true (`engine/orchestrator/stages.ts`). | K0 seat set is the `fast` council plus spec writer, builder, and one reviewer | The first intent that needs more than one slice, or a retro that blames slicing | doc 18 §1, doc 04 §1 | none yet |
| No learn seat. `learn.enabled` is forced off at intake, so `released → done` (`engine/orchestrator/intent.ts`). | Learn needs outcome data, which needs the synthetic traffic generator (Q-D3) | F18 lands | doc 11 §3, doc 18 §4 | F18 |
| No retro seat. The retro artifact says tuning proposals are written by hand. | Tuning automation comes after evidence from real changes | Three changes reach `done`, or F9 is pulled | doc 11 §1, doc 18 §4 | F9 |
| Mini-gates are replaced by block-on-abstain. A seat that abstains (P11) sends the change to `blocked`, and a human resumes it with `factory resume`. | No UI or question queue in K0 | F2 (gate pages) adds a place to answer questions | doc 04 §4 (P11), doc 14 §4 | F2 |
| Decision records are written to `work/<id>/decision-record.md`, not `company-os/decisions/`. | Agents never write the vault directly (doc 10 §3). Moving a record needs a reviewed change flow. | Retro proposals can open company-os changes (F9), or the first change reaches `done`. **Trigger met 2026-12-06:** A1 reached `done`; its record is still in `work/A1-tenancy/`. | doc 10 §2, doc 12 §7 | F9 |
| Work orders run one after another in a single `build` stage, in one worktree. | Parallel worktrees need rate-limit data (Q-B3) and merge rules | Q-B3 answered, and a change with independent work orders shows the wait | doc 14 §5 | none yet |
| The K0 incident minimum (`factory incident open\|mitigate\|resolve`, post-merge detection, `factory rollback`) is not in the CLI. | The CLI covers the change lifecycle first: `new, submit, run, gate, status, resume, verify-audit` | The Tier A parity-break scenario is demoed, or F12 starts | doc 21 §12 | F12 |
| `npm run status` (generate IMPLEMENTATION-STATUS from the event stores) doesn't exist. The file is still hand-maintained. | Needs a change to reach `done` first, so there is something to generate from | The first change reaches `done`. **Trigger met 2026-12-06:** A1 reached `done`. Not yet scheduled. | IMPLEMENTATION-STATUS §4, doc 13 | none yet |
| Not all of P1–P28 is enforced. K0 enforces the doc 18 §1 core (P1, P3–P6, P8) plus parts of other rules where the code needed them (for example the P9 oracle deny and the P10 acceptance lock). | K0 scope (doc 18 §1). The other rules arrive with the changes that need them. | Each rule's owning backlog item | doc 04 §4, doc 09 Phase 1 | F4, F17, F18 |
| Every profile is Opus-only (`models.tiers` all map to `opus`, allowlist `[opus]`). Tier routing to haiku, sonnet, or fable is not used. | One model keeps K0 runs comparable while the kernel is new | M11 cost data from the first changes, and Q-B4 (pinned model IDs) | doc 05 §2 | none yet |

## 2. Factory capabilities scheduled as stretch

| Item | Why deferred | Trigger to revisit | Owner doc | Backlog ID |
|---|---|---|---|---|
| MCP context broker (`context_pack`, `lookup_term`, `freshness`, `may`) and the `context:build` graph. Today `company-os/context/packs.yaml` is a static manifest. | Retro data on spec defects should justify it | Retro evidence that seats miss or misuse context | doc 17 §4–§6 | F5 |
| Metrics dashboard and trace scorers | Needs enough changes to measure | About three changes reach `done` | doc 13 §6–§7 | F6 |
| Profiles and templates editors, live cost forecast in the UI | Files and git review are enough while one PM runs the factory | Editing by hand becomes a retro complaint | doc 07 §1, doc 09 Phase 2 | F7 |
| G5 gate page in the control plane | G1–G4 come first. G5 has no data until F18. | F18 lands | doc 09 Phase 2, doc 07 | F2 (extension) |
| Experiment readout in the post-release assessment | It is the last part of F18 and may slip | F18's flags, canary, and assessment are done | doc 18 §4 row 7a, doc 12 §10.3 | F18 |
| Delivery Tier B (Forgejo, CI, k3d, Argo CD, Prometheus, Alertmanager) | About 3 days of work. Tier A proves the workflow. | Q-G3 answered yes before the deadline (Q-A4) | doc 15, doc 09 Phase 6 | F8 |
| Autonomy ladder and retro → tuning automation | Needs evidence per area first | Enough accepted changes per area to promote one | doc 14 §7 | F9 |
| Pluggable scoring (model registry, estimator seat, backlog view). K0 uses the static order in doc 18 §4. | The static order is enough for a short backlog | The backlog grows past what one PM can order by hand | doc 19 §10 | F10 |
| Work hierarchy (themes, epics, rollups) | Flat changes are enough for the POC backlog | Changes start needing parents | doc 20 | F11 |
| Incident management (state machine, investigator seat, runbooks, freeze) | Needs Tier B for most scenarios | Tier B, or a real escaped defect | doc 21 | F12 |
| Inbound triggers, cadence scheduler, live context tools, capability catalog and k8s sandbox | Integration work after the core loop | Q-H1 (a Linear workspace), Tier B for live metrics | doc 22 §7 | F13–F16 |
| Demo-app backlog items 4–7 (period close, territories, rollups, brand templates and overlays) | Items 0–3 and 8 are the must-ship set. Item 9 (A9) is also stretch but already in flight, so it is not deferred | Must-ship done before the deadline | doc 08 §3 | A4–A7 |
| Vault sync with Notion or Confluence, Loom-style code-linked memories | Plain files in git are enough for the POC | A team adopts the vault | doc 10 §1 | none yet |
| Swap the file-based context graph for Loom or DataHub | Scale doesn't demand it | The graph gets too slow or too big for files | doc 17 §6 | none yet |

## 3. Checks and security

| Item | Why deferred | Trigger to revisit | Owner doc | Backlog ID |
|---|---|---|---|---|
| Automated axe accessibility scan (`accessibility.axe`) | Needs a headless browser in verify | The QA validator gets a headless browser | doc 12 §9, Q-I4 | F17 (follow-up) |
| Gate runner: rerun a test file that timed out and flag it `flaky`, instead of failing verify and spending a build loop | K0's gate treats a timeout as a failure. A8 fixes the known cause (the PGlite startup hang), and a rerun policy needs rules on how many reruns are allowed and how a flaky verdict reaches G4 | A1 lost a build loop to a hang (gate run `20261206T131523057Z-20064f40`). Revisit if a timeout recurs after A8, or when F17 adds more checks to verify | doc 14 §11 | none yet |
| Ledger the cost of a seat call killed by the timeout | A killed `claude -p` returns no JSON, so the runner records $0 although tokens were spent. The ledger under-counts (P4 and the cost-honesty rule). A fix needs the CLI to report partial cost, or a per-call estimate charged on timeout | A8 build loop 0: a builder call was killed after 300 s and debited $0.00 (2026-12-07). Revisit before any change whose budget is tight, or if a second timeout happens | doc 05 §3 | none yet |
| Real OS sandbox or container for the builder. The CLI's Read tool can't be limited to a path set except through deny rules (`Read(./demo-app/legacy/**)`, which also cover Glob and Grep). | Deny rules plus the worktree cwd pass the negative controls for P9 today | A negative control escapes, or the builder needs broader file access | doc 14 §9, Q-B6 | none yet |

## 4. Discovery and scoring

| Item | Why deferred | Trigger to revisit | Owner doc | Backlog ID |
|---|---|---|---|---|
| Opportunity Score model (Ulwick ODI). Registered with `enabled: false`. | No real survey data. P19 allows only human-confirmed inputs, and synthetic personas can't supply customer ratings. | A survey data source exists, with importance and satisfaction per desired outcome | doc 19 §3.1, doc 10 §2.1 | F10 |
| Importance and satisfaction numbers for job maps | Same reason. Job maps use the structure now and defer the numbers. | Real interviews or a survey | doc 10 §2.1 | none yet |
| Kano classification from synthetic interviews | A synthetic Kano answer is a guess presented as data | Q-S4 answered, or real interviews exist | doc 19 §3, Q-S4 | F10 |

## 5. Decisions deferred until there is data (OPEN-QUESTIONS `deferred` rows)

| Item | Why deferred | Trigger to revisit | Owner doc | Backlog ID |
|---|---|---|---|---|
| Spec size budgets | Need calibration | After 3 changes | doc 16 §5, Q-C3 | none yet |
| WIP limit of 1 factory and 1 demo-app change in build | Need data | Retro shows waiting or starvation | doc 18 §5, Q-E4 | none yet |
| 7 council seats vs 3–4 (profile A/B) | Need data | The A/B on backlog item 2 | doc 05 §5, Q-F1 | none yet |
| Weights for composite AI-era effort | Need calibration | After 3 changes | doc 19 §4, Q-S3 | F10 |

## 6. Org chart and digital twins

K0 has an org chart and twins in suggest mode only (doc 10 §2.2, doc 04 §3.1, P28).

| Item | Why deferred | Trigger to revisit | Owner doc | Backlog ID |
|---|---|---|---|---|
| Twin delegation ladder: shadow → suggest → delegate, only on gate × label pairs the person opts into, after for example ≥20 decisions at ≥90% agreement. Never for G4 Acceptance on `money`, `tenancy`, `pii`, or `security`, never for rejects, budget raises, or promoting a twin. | P28 forbids a twin from deciding. There is no agreement data yet, and delegating a human's judgment needs evidence first. | DiagMtrc28 data exists for one person on one gate × label pair | doc 14 §7, doc 04 §4 (P28) | F19 |
| Enforced gate routing (only a gate's owners may decide it) | One real person decides every gate in the POC. Routing is shown in the brief as advice. | A second real person decides gates, or a decision by a non-owner is flagged in a retro | doc 04 §3.1, doc 10 §2.2 | F19 |
| Ingesting message history (Slack, email, meeting notes) into twins | Profiling from communications needs a stronger legal basis, consent scope, and works-council review (doc 12 §9.3). Gate decisions and PM notes are enough to start. | DiagMtrc28 plateaus and a retro blames missing context, and the privacy review approves a source | doc 12 §9.3, `company-os/policies/privacy.md` | none yet |
| Twin transparency UI: a person can view, correct, and delete their twin and its inputs | No control plane yet. In K0 a person can read their twin's outputs in `work/*/twins/`. | The control plane (F2) exists | doc 07, doc 12 §9.3 | F2 (extension) |
| A real HR or directory source for the org chart | The 9 synthetic people are a demo stand-in | A real team adopts the factory | doc 10 §2.2 | none yet |

## 7. Demo-app follow-ups named at G4

Each row comes from the notes of a G4 decision in `work/<change>/gates/`. They were accepted as known limits so the first version could ship, and none blocks a later change today.

| Item | Why deferred | Trigger to revisit | Owner doc | Backlog ID |
|---|---|---|---|---|
| A0: dark mode was not visually confirmed. Only the CSS tokens are tested. | The G4 browser check ran in light mode only | The automated browser check (`accessibility.axe`, §3) lands, or any dark-mode report | `demo-app/DESIGN.md`, `openspec/changes/archive/2026-12-07-add-app-shell-page/` | none yet |
| A9: `design.md` says the 500 handler logs the full error, but since the G4 fix it logs only a safe summary (error name, SQLSTATE, constraint) | Doc-only drift found at the live smoke; the code and its privacy test are right | The next change that touches the A9 error path or its design | `openspec/changes/archive/2026-12-07-add-location-contact-details/design.md` | none yet |
| A9: route lookup lets a `:param` route shadow a page route of the same shape | No collision exists today | A new page route whose path matches an existing `:param` API route | doc 08 §3 (item 9), `demo-app/src/server.ts` | none yet |
| A10: buttons and the nav link use browser defaults, not `demo-app/DESIGN.md` tokens | Not covered by any acceptance test; it was found in the G4 browser check | The next `ui` change, or A7's brand overlay | `demo-app/DESIGN.md` | none yet |
| Paging on list endpoints (A10 locations, A2 jobs and invoices). A10 has a G2 waiver with a test that demo data stays under 100 rows per franchisor. | Not needed at demo size; trimmed at G2 to keep the first version small | A franchisor passes 100 rows, or A6 rollups need it | `company-os/domain/api-conventions.md`, doc 08 §3 | A6 |
| A10: no `franchisee.created` analytics event | Trimmed at G2 with the other event tests | A metric needs location creation counts | `company-os/analytics/event-taxonomy.md` | none yet |
| A10: no feature-flag registry. A10 ships without a flag. | Flags arrive with release control | F18 lands | doc 12 §10.1 | F18 |
| A10: no `Cache-Control` header on the A1 and A9 routes, which return tenant and contact data | Trimmed at G2: A10 doesn't change those routes | The next change that touches those routes, or a privacy review | `company-os/policies/privacy.md`, `company-os/domain/api-conventions.md` | none yet |
| A2: POST bodies are validated after the caller-kind lookup, not before (`api.body` order) | Found by the reviewer at G4; no wrong result, only the order of checks | The next change to the invoicing routes | `company-os/domain/api-conventions.md` | none yet |
| A2: an idempotency key replayed against an invoice the key has never seen does not return `409 idempotency_key_conflict` | Found by the reviewer at G4; the same-invoice replay and conflict cases work | The next change to payments, or A4 | `company-os/domain/money.md`, `company-os/domain/api-conventions.md` | none yet |
| A2: the tenant-parent test doesn't assert `refunds.franchisor_id` | Found by the reviewer at G4; the column is set, but the test doesn't check it | The next change to refunds | doc 08 §3 (items 1 and 2) | none yet |
| A2: a fully refunded paid invoice can't be voided (status stays `paid`, G2 refund-status option 1) | Chosen at G2 to keep the money state machine small | Finance asks to void refunded invoices, or A4 period close needs it | `company-os/domain/money.md` (M10) | none yet |
| A2: deposits (M5) are not built | Deferred at G2: A3 doesn't need them | A feature or royalty rule needs deposits | `company-os/domain/money.md` (M5) | none yet |
