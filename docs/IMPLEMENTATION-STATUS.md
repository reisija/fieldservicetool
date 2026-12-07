# Implementation status and cost ledger

This doc records **what has actually been built and what it cost**. It is the honest counterpart to the design docs.

- Status values: `designed` (in the docs only), `in progress`, `built` (merged, with gate evidence), `released` (part of a pinned factory release, or deployed for the demo app).
- **K0 exception.** K0 is hand-built outside the factory by design (doc 18 §1). Its rows say `built` because the code exists and its tests pass, but they are **not gate-evidenced**: no factory gate run and no G4 decision stand behind them. Its spec is to be written retroactively through the recover stage once F4 exists (doc 18 §5).
- The plan is for this file to be **generated** from `audit.jsonl`, `telemetry.jsonl`, and `factory/releases/` by `npm run status`, so it can't drift. That command doesn't exist yet ([DEFERRED](DEFERRED.md) §1), so the file is still maintained by hand.

_Last updated: 2026-12-07 (manual)._

## 1. Summary

| Area | Status | Factory version | Evidence |
|---|---|---|---|
| Design documentation | **built** | n/a | 27 docs (00–22 plus status, open questions, glossary, deferred), 23 templates, 1 deck (`deck/intent-to-ship.md`, plus build scripts and a README in `deck/tools/` and the v1 deck in `deck/archive/`), README, AGENTS.md, DESIGN.md, demo-app/DESIGN.md (58 Markdown files incl. `deck/SLIDE.md`, ~7,200 lines). Separately, `.claude/` holds the `/new-intent` skill (`.claude/skills/new-intent/SKILL.md`) and 3 project memory notes (`.claude/memory/`). |
| K0 kernel (engine, runner, seats, gate, CLI gates, benchmark, negative controls) | **built** (hand-built, not gate-evidenced) | v0 (not yet tagged) | `engine/`, `seats/`, `bench/`. `npm run check:factory`: 198 tests pass (last run 2026-12-07), benchmark caught 5/5. |
| Control plane UI | designed | n/a | doc 07, factory backlog F1–F2, F7 |
| PM factory (council, clarify, spec, readiness) | designed | n/a | docs 03, 14, 16, backlog F3–F4 |
| Build factory (worktree, work orders, gate, reviewers) | designed | n/a | docs 12, 14, K0 + F4 |
| Context broker + semantic layer | designed | n/a | doc 17, F5 |
| Metrics dashboard + trace scorers | designed | n/a | doc 13, F6 |
| Org chart + digital twins (suggest only, P28) | built (K0 scope, hand-built, test-evidenced only, not gate-evidenced) | v0 (not yet tagged) | `company-os/org/`, `engine/orchestrator/twins.ts`, `seats/twin.md`, doc 04 §3.1, doc 10 §2.2. 7 tests in `engine/orchestrator/twins.test.ts`. First agreement data (DiagMtrc28), all for Alex ze PM: A1 G4 predicted accept, actual accept; A9 G1 predicted approve, actual approve; A9 G2 predicted `decided`, actual `decided` (choice-level agreement not scored). Three points, far below the F19 bar. Delegation is F19 (stretch). |
| Company OS vault seed | in progress | n/a | 42 files in `company-os/` (drafted, plus the constitution, incl. `domain/api-conventions.md`, `domain/money.md` and `domain/rules/`), incl. `semantic/`, `policies/`, `context/packs.yaml`, 5 job maps in `customers/jobs/`, 1 synthetic brand overlay, and the org chart in `org/` (10 people, 9 synthetic, doc 10 §2.2). Drafted from the public site, `status: draft`, unreviewed. doc 10 §4 |
| Demo app seed + parity oracle | **built** (hand-built, not gate-evidenced) | n/a | `demo-app/` (server, PGlite with RLS, migration runner, gate scripts, `legacy/` oracle, parity harness). `cd demo-app && npm run check` passes (parity skipped until A3 adds the royalty module). |
| Demo app backlog A0–A10 | A0, A1, A2, A8, A9, A10 **built** (gate-evidenced), A3 in progress, A4–A7 designed | v0 | doc 08 §3, §2 below |
| Delivery Tier B | designed | n/a | doc 15, F8 |

**What runs today:** the K0 CLI (`npm run factory -- new|submit|run|gate|status|resume|budget|loops|note|amend|sync|respec|twins|verify-audit`, doc 04 §2.1), the factory tests, and the demo-app gate. Six demo-app changes have gone through K0 end to end and were accepted at G4 and merged into local `main`: A1 (2026-12-06), then A8, A0, A9, A10 and A2 (all 2026-12-07). They are the only gate-evidenced rows. A3 is in progress. A first A2 change was rejected at G1 and recreated from a fixed intent as `A2-jobs-invoices-r2`.

**Delegated decisions.** Most gate decisions from A8's G3 onward were not made by the PM in the moment. The PM pre-approved all gates up to A0, and on 2026-12-07 delegated approve and reject decisions to Claude until the first version (A10, A2, A3) is built, to avoid delays (`.claude/memory/gate-delegation-first-version.md`). Those decisions are recorded with approver "Alex ze PM", because the engine accepts only a human approver (P28), and their notes start with "[Pre-approved upfront by the PM …; recorded by Claude.]" or "[Delegated by the PM on 2026-12-07 until first version; decided by Claude.]". The same applies to the A10 and A2 protected-test amendments and A2's loop-cap raise. Budget raises were explicit PM instructions. Decisions with no delegation tag were made by the PM live in the Claude Code session and recorded by Claude in their words: A1 G1–G4, A9 G1, G2, both G3s and both G4s, A8 G1 and G2, A10 G1, and the first A2's G1 reject. Before each delegated G4 accept, Claude produced local evidence (a gate run on the merged code, and a browser check for UI changes). Each row in §2 says which of its decisions were delegated. This is weaker evidence than a human decision at every gate, and DiagMtrc28 twin agreement on these gates measures agreement with Claude's decisions, not the PM's.

## 2. Component checklist (updated per change)

| ID | Component | Target | Status | Change ID | Version | Gate evidence | Cost (USD) | Human min |
|---|---|---|---|---|---|---|---|---|
| K0.1 | State machine + file store | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.2 | Policy core (P1, P3–P6, P8) | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.3 | Agent runner (`claude -p`, Q-B1 answered) | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.4 | Seats: council (every seat the profile lists), spec writer, builder, reviewer, triage, twin. Council prompts: pm, architect, skeptic, ux, analytics, nfr, money, plus privacy and security, which run only when a profile or an intent's `overrides` lists them. 14 prompts in `seats/`. Label-driven seats (P23) are deferred ([DEFERRED](DEFERRED.md) §1). A1's council ran only pm, architect, and skeptic, before this was wired. | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.5 | Deterministic gate + diff scan + protected paths | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.6 | CLI gates | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.7 | Benchmark seed (5) + negative controls (5) | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; benchmark 5/5 in `bench/bench.test.ts` | n/a | n/a |
| K0.8 | Org chart, advisory gate owners, twin seat (suggest only), P28 | factory | built (hand-built, not gate-evidenced) | n/a (bootstrap) | v0 | not gate-evidenced; `npm run check:factory` 198/198 (2026-12-07). First twin agreement data from A1 and A9 (see §1). | n/a | n/a |
| K0.9 | Spec-time guards and structured gate briefs (after the two lost A9 runs): `company-os/domain/api-conventions.md` packed for architect, spec writer and reviewer; deterministic `api-case` readiness check (`engine/orchestrator/api-case.ts`); existing frozen acceptance tests in the spec pack (max 8 files, 120 lines each); council `agreed[]` items tagged `origin` `intent`/`added` with `costHint`, grouped in the G2 brief; `readiness.contractRisks` printed first in the G3 brief, gaps as bullets | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; 14 tests: 6 in `engine/orchestrator/api-case.test.ts`, 7 in `engine/orchestrator/briefs.test.ts`, 1 in `seats/seats.test.ts`; `npm run check:factory` 198/198 (2026-12-07) | n/a | n/a |
| K0.10 | Operator commands and guards added while running A1–A3 (2026-12-06 to 2026-12-07): audited budget raise `budget` (doc 04 §2.1, P14); PM notes `note` and `resume --notes` (doc 04 §2.1); gate names (doc 04 §3); twins, suggest only, and `twins` (doc 04 §3.1, P28; see K0.8); protected-test amendment `amend` (doc 04 §2.1, P10); `sync` with main and `--keep-conflicts` (doc 04 §2.1); `respec`, `blocked → spec` (doc 04 §2); audited loop-cap raise `loops` (doc 04 §2.1, P3); `new --id` (doc 04 §2.1); builder shell fix, tool names to `--tools` and command patterns to `--allowedTools` (doc 03); builder and spec-writer seat timeouts, 20 and 15 min (no doc owner; see the timeout row in [DEFERRED](DEFERRED.md) §3); council runs every seat the profile lists (doc 05, K0.4); the `api-case` check, frozen tests in the spec pack, the G2 scope guard (origin-tagged agreed items) and the G3 contract-risks brief (doc 04 §3, K0.9); the spec-delta-apply check, `engine/orchestrator/delta-check.ts` (no doc owner); G1 profile re-snapshot keeps audited budget raises (doc 05); spec-writer rules: acceptance tests live in `test/acceptance`, and tests assert the change's own items, never exact app-wide lists of routes, migrations or nav (`seats/spec-writer.md`, doc 14) | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `engine/**/*.test.ts` and `seats/seats.test.ts`, `npm run check:factory` 198/198 (2026-12-07). Each was added after a real change hit the gap. | n/a | n/a |
| A1 | Tenant hierarchy and isolation | demo-app | **built** (merged into local main, merge commit `ad5f8cc`). Acceptance test 16 hung intermittently on PGlite startup (`openDb()`); A8 fixed it. | A1-tenancy | v0 | gate run `20261206T132902339Z-dad5e18a`; G4 **accept** by Alex ze PM, 2026-12-06 | 13.28 (`work/A1-tenancy/state.json`) | not tracked |
| A8 | Fix the intermittent database startup hang | demo-app | **built** (merge `90f20c3`). Blocked in build on a bad frozen test, sent back to spec with the first `respec`, frozen a second time. Claude produced RED/GREEN evidence locally: the regression test fails on the old `db.ts`, and `npm run check` passed 5 runs in a row. Decisions: G1 and G2 by the PM; G3 (both) and G4 pre-approved, recorded by Claude. | A8-db-startup-hang | v0 | gate run `20261207T061506308Z-ca7b7129`; G4 **accept** by Alex ze PM (pre-approved, recorded by Claude), 2026-12-07 | 4.75 (`work/A8-db-startup-hang/state.json`) | not tracked |
| A0 | App shell and status page | demo-app | **built** (merge `0775bf6`). The first G4 sent it back to build: a headless-Chrome check found the header clipped at 360px, which the static tests had missed. Fixed in one build pass, then synced with main. Dark mode not visually confirmed ([DEFERRED](DEFERRED.md) §7). Decisions: all five pre-approved, recorded by Claude. | A0-app-shell | v0 | gate run `20261207T062924953Z-732e4299` (the run after the G4 reject; the accept note cites the browser evidence, not the run ID); G4 **accept** by Alex ze PM (pre-approved, recorded by Claude), 2026-12-07 | 3.39 (`work/A0-app-shell/state.json`) | not tracked |
| A9 | Location contact details (stretch) | demo-app | **built** (merge `c5f925b`). Two build runs were lost to a frozen contract risk (snake_case keys against A1's camelCase API), so it was sent back with `respec` and frozen a second time; this led to K0.9. An audited amendment let it extend A1's route-coverage test. G4 sent it back once to merge A0's handler changes (`sync --keep-conflicts`) and to stop logging contact data on a 500. Live smoke on the merged code. Decisions: G1, G2, the first G3 and the G4 reject by the PM; the second G3 pre-approved, recorded by Claude; the G4 accept was decided live by the PM (no delegation tag). | A9-location-contact | v0 | gate run `20261207T065405611Z-7566dfec`; G4 **accept** by Alex ze PM, 2026-12-07 | 19.98 (`work/A9-location-contact/state.json`) | not tracked |
| A10 | Locations page | demo-app | **built** (merge `9a3a25c`). An audited amendment let it change A0's empty-nav test (exact markup only). Two gate runs failed `command` before the third passed. The G1 profile re-snapshot overwrote the $30 budget raise, which was re-applied and then fixed in the engine (K0.10). Browser check (headless Chrome): tenant switch leaves no other tenant's data in the DOM, cards at 360px, no contact values in the server log. Decisions: G1 by the PM (no note); G2, G3, G4 and the amendment delegated, decided by Claude. | A10-locations-page | v0 | gate run `20261207T074509788Z-7605e7fa`; G4 **accept** by Alex ze PM (delegated, decided by Claude), 2026-12-07 | 13.92 (`work/A10-locations-page/state.json`) | not tracked |
| F1 | Board + change detail | factory | designed | n/a | n/a | n/a | n/a | n/a |
| F2 | Gate pages G1–G4 | factory | designed | n/a | n/a | n/a | n/a | n/a |
| A2 | Jobs and invoices per location | demo-app | **built** (merge `20d27f0`), as change `A2-jobs-invoices-r2`. The first change, `A2-jobs-invoices`, was rejected at G1 ($0.19) because its snapshot held a stale bullet and a PM decision lost to a tooling error, and was recreated with `new --id`. Two readiness fails at spec; two audited amendments (A1 route coverage, A9's exact migration list); the build loop cap was raised 3 → 4 for one more attempt. G4 sent it back once for a merge conflict in `api-conventions.md`. Live money smoke on the merged code: idempotent replay, overpay and over-refund 409s, tenant isolation. Decisions: all delegated, decided by Claude. | A2-jobs-invoices-r2 | v0 | gate run `20261207T085126216Z-9933b589`; G4 **accept** by Alex ze PM (delegated, decided by Claude), 2026-12-07 | 22.18 (`work/A2-jobs-invoices-r2/state.json`), plus 0.19 for the rejected `A2-jobs-invoices` | not tracked |
| F3 | Full council | factory | designed | n/a | n/a | n/a | n/a | n/a |
| F4 | Clarify, validation contract, oracle blindness | factory (kernel) | designed | n/a | n/a | n/a | n/a | n/a |
| F17 | Non-functional review (labels, packs, perf smoke, migration reversibility) | factory | designed | n/a | n/a | n/a | n/a | n/a |
| A3 | Royalty parity | demo-app | in progress (at last check 2026-12-07: state `spec`, G1 approved, G2 decided, at least one readiness fail; budget raised $30 → $45 by PM instruction). G1 and G2 delegated, decided by Claude. | A3-royalty-parity | v0 | none yet | 15.49 so far, still running (`work/A3-royalty-parity/state.json`) | not tracked |
| F18 | Release control (flags, canary, synthetic traffic, post-release assessment, experiments) | factory | designed | n/a | n/a | n/a | n/a | n/a |
| F5–F16, F19, A4–A7 | see doc 18 §4 (F13–F16: doc 22 §7; F19 twin delegation: doc 14 §7.1). Stretch, and listed with their triggers in [DEFERRED](DEFERRED.md) §2 (F19: §6). | both | designed | n/a | n/a | n/a | n/a | n/a |

## 3. Cost ledger

### 3.1 Design and K0 build session (Claude Code, hand-built)

| Item | Value | Source |
|---|---|---|
| Model spend, design + K0 build session | **$27.03** at the last reading (2026-12-06) | the user's `/cost` output in the Claude Code session |
| Parallel doc agents (design spec, README, deck) | included in the session total | n/a |
| Web research fetches | included in the session total | n/a |
| Factory runs (separate from the session) | see §3.2: $77.51 for the six accepted changes, $0.19 for the rejected first A2, and $15.49 for A3 so far ($93.18 in all) | `work/*/state.json` `budget.spentUsd`, `work/*/audit.jsonl` `budget.debit` |
| Human time | not tracked | n/a |

### 3.2 Build phase (from K0 onward, automatic)
Each accepted change appends one row, computed from telemetry (doc 13: M11, M11w, M12):

| Change | Target | Profile | Forecast USD | Actual USD | Waste % | Calls | Loops (spec/build/review) | Human min | Factory ver |
|---|---|---|---|---|---|---|---|---|---|
| A1-tenancy (accepted 2026-12-06) | demo-app | thorough | 6 expected, 10 max (forecast). Budget raised $10 → $20 by a written waiver (Alex ze PM, 2026-12-06) after the spec missed readiness. | 13.28 (13.279957) | n/a | 33 | 2/2/0 | not tracked | v0 |
| A8-db-startup-hang (accepted 2026-12-07) | demo-app | fast | 3 expected, 10 max (forecast). Cap raised $3 → $10 by waiver (Alex ze PM, 2026-12-06). | 4.75 (4.752648) | n/a | 27 | 1/2/1 | not tracked | v0 |
| A0-app-shell (accepted 2026-12-07) | demo-app | fast | 1.50 expected, 3 max (forecast). Cap raised $3 → $20 by waiver (PM instruction, 2026-12-07). | 3.39 (3.387046) | n/a | 16 | 0/0/0 (plus one G4 reject to build) | not tracked | v0 |
| A9-location-contact (accepted 2026-12-07) | demo-app | standard | 9 expected, 15 max (forecast). Cap raised $15 → $30 by waiver (Alex ze PM, 2026-12-06). | 19.98 (19.983783) | n/a | 53 | 1/2/0 (plus one respec and one G4 reject to build) | not tracked | v0 |
| A10-locations-page (accepted 2026-12-07) | demo-app | standard | 12 expected, 20 max (forecast). Cap raised $20 → $30 by PM instruction, applied twice because of the G1 re-snapshot bug. | 13.92 (13.923809) | n/a | 39 | 1/2/0 | not tracked | v0 |
| A2-jobs-invoices (rejected at G1 2026-12-07) | demo-app | standard | 14 expected, 20 max (forecast) | 0.19 (0.18841) | n/a | 2 | 0/0/0 | not tracked | v0 |
| A2-jobs-invoices-r2 (accepted 2026-12-07) | demo-app | standard | 14 expected, 20 max (forecast). Cap raised $20 → $30 by PM instruction. Build loop cap raised 3 → 4 (delegated). | 22.18 (22.178461) | n/a | 57 | 2/4/0 (plus one G4 reject to build) | not tracked | v0 |
| A3-royalty-parity (in progress, not accepted) | demo-app | thorough | 18 expected, 30 max (forecast). Cap raised $30 → $45 by PM instruction. | 15.49 so far (15.486575) | n/a | 27 so far | 1/0/0 so far | not tracked | v0 |
| **Total, accepted changes (6)** | | | 45.50 expected, 78 max (forecast) | **77.51** | | 225 | | | |
| **Total, all factory runs** | | | | **93.18** (incl. the rejected A2 and A3 so far) | | 254 | | | |

Calls are the `budget.debit` events in each change's `audit.jsonl`. Waste % needs the trace scorers (F6). A1 lost one build loop to a timeout from the startup hang (gate run `20261206T131523057Z-20064f40`); it is not yet scored as waste. Timed-out seat calls are debited $0, so every actual above may under-count ([DEFERRED](DEFERRED.md) §3). All six accepted changes spent more than their expected forecast, and four (A1, A0, A9, A2) more than their forecast max.

### 3.3 Budget vs plan
| Scope | Planned (doc 09) | Actual to date |
|---|---|---|
| Must-ship (K0 + A0–A3 + A8 + F1–F4 + F17–F18) | about $25–50 in model spend, plus a K0 build session (estimate pending). A8, F17 and F18 not yet estimated. | $27.03 for the design + K0 build session (last `/cost` reading), plus $43.79 in factory runs for A0, A1, A2 (incl. the rejected first run) and A8, all done, plus A3 15.49 so far. Factory spend on the demo-app items alone already passes the plan's upper bound once A3 is counted, and no F item has started. |
| Stretch (F5–F16, A4–A7, A9, A10, Tier B) | not estimated | $33.91 (A9 $19.98 and A10 $13.92, both done) |

## 4. How this file stays honest
- Once `npm run status` exists, it is generated from the event stores, and a diff check in `check:factory` fails if the file was hand-edited.
- Every "built" row must link gate evidence, meaning a gate run ID and a G4 decision. K0 rows are the one exception and say so (doc 18 §1).
- Costs come only from `agent.call.completed.usd`. Estimates are labelled as forecasts.
