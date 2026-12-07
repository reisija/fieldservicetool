# Implementation status and cost ledger

This doc records **what has actually been built and what it cost**. It is the honest counterpart to the design docs.

- Status values: `designed` (in the docs only), `in progress`, `built` (merged, with gate evidence), `released` (part of a pinned factory release, or deployed for the demo app).
- **K0 exception.** K0 is hand-built outside the factory by design (doc 18 §1). Its rows say `built` because the code exists and its tests pass, but they are **not gate-evidenced**: no factory gate run and no G4 decision stand behind them. Its spec is to be written retroactively through the recover stage once F4 exists (doc 18 §5).
- The plan is for this file to be **generated** from `audit.jsonl`, `telemetry.jsonl`, and `factory/releases/` by `npm run status`, so it can't drift. That command doesn't exist yet ([DEFERRED](DEFERRED.md) §1), so the file is still maintained by hand.

_Last updated: 2026-12-07 (manual)._

## 1. Summary

| Area | Status | Factory version | Evidence |
|---|---|---|---|
| Design documentation | **built** | n/a | 27 docs (00–22 plus status, open questions, glossary, deferred), 23 templates, 1 deck (`deck/intent-to-ship.md`, plus build scripts and a README in `deck/tools/` and the v1 deck in `deck/archive/`), README, AGENTS.md, DESIGN.md, demo-app/DESIGN.md (57 Markdown files, ~6,700 lines). Separately, `.claude/` holds the `/new-intent` skill (`.claude/skills/new-intent/SKILL.md`) and 3 project memory notes (`.claude/memory/`). |
| K0 kernel (engine, runner, seats, gate, CLI gates, benchmark, negative controls) | **built** (hand-built, not gate-evidenced) | v0 (not yet tagged) | `engine/`, `seats/`, `bench/`. `npm run check:factory`: 193 tests pass (last run 2026-12-07), benchmark caught 5/5. |
| Control plane UI | designed | n/a | doc 07, factory backlog F1–F2, F7 |
| PM factory (council, clarify, spec, readiness) | designed | n/a | docs 03, 14, 16, backlog F3–F4 |
| Build factory (worktree, work orders, gate, reviewers) | designed | n/a | docs 12, 14, K0 + F4 |
| Context broker + semantic layer | designed | n/a | doc 17, F5 |
| Metrics dashboard + trace scorers | designed | n/a | doc 13, F6 |
| Org chart + digital twins (suggest only, P28) | built (K0 scope, hand-built, test-evidenced only, not gate-evidenced) | v0 (not yet tagged) | `company-os/org/`, `engine/orchestrator/twins.ts`, `seats/twin.md`, doc 04 §3.1, doc 10 §2.2. 7 tests in `engine/orchestrator/twins.test.ts`. First agreement data (DiagMtrc28), all for Alex ze PM: A1 G4 predicted accept, actual accept; A9 G1 predicted approve, actual approve; A9 G2 predicted `decided`, actual `decided` (choice-level agreement not scored). Three points, far below the F19 bar. Delegation is F19 (stretch). |
| Company OS vault seed | in progress | n/a | 39 files in `company-os/` (38 drafted plus the constitution, incl. `domain/api-conventions.md`), incl. `semantic/`, `policies/`, `context/packs.yaml`, 5 job maps in `customers/jobs/`, 1 synthetic brand overlay, and the org chart in `org/` (10 people, 9 synthetic, doc 10 §2.2). Drafted from the public site, `status: draft`, unreviewed. doc 10 §4 |
| Demo app seed + parity oracle | **built** (hand-built, not gate-evidenced) | n/a | `demo-app/` (server, PGlite with RLS, migration runner, gate scripts, `legacy/` oracle, parity harness). `cd demo-app && npm run check` passes (parity skipped until A3 adds the royalty module). |
| Demo app backlog A0–A9 | A1 **built** (gate-evidenced), A9 in progress, A0, A2–A8 designed | v0 | doc 08 §3, §2 below |
| Delivery Tier B | designed | n/a | doc 15, F8 |

**What runs today:** the K0 CLI (`npm run factory -- new|submit|run|gate|status|resume|verify-audit`), the factory tests, and the demo-app gate. The first live change, A1, went through K0 end to end and was accepted at G4 on 2026-12-06. It is the only gate-evidenced row. The second, A9, is in progress. The repo now has a local git history: A1 merged into `main` as `ad5f8cc`, and A9 works on branch `change/A9-location-contact`.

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
| K0.8 | Org chart, advisory gate owners, twin seat (suggest only), P28 | factory | built (hand-built, not gate-evidenced) | n/a (bootstrap) | v0 | not gate-evidenced; `npm run check:factory` 193/193 (2026-12-07). First twin agreement data from A1 and A9 (see §1). | n/a | n/a |
| K0.9 | Spec-time guards and structured gate briefs (after the two lost A9 runs): `company-os/domain/api-conventions.md` packed for architect, spec writer and reviewer; deterministic `api-case` readiness check (`engine/orchestrator/api-case.ts`); existing frozen acceptance tests in the spec pack (max 8 files, 120 lines each); council `agreed[]` items tagged `origin` `intent`/`added` with `costHint`, grouped in the G2 brief; `readiness.contractRisks` printed first in the G3 brief, gaps as bullets | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; 14 tests: 6 in `engine/orchestrator/api-case.test.ts`, 7 in `engine/orchestrator/briefs.test.ts`, 1 in `seats/seats.test.ts`; `npm run check:factory` 193/193 (2026-12-07) | n/a | n/a |
| A1 | Tenant hierarchy and isolation | demo-app | **built** (merged into local main, merge commit `ad5f8cc`). Known issue: acceptance test 16 hangs intermittently on PGlite startup (`openDb()`), fixed by A8. | A1-tenancy | v0 | gate run `20261206T132902339Z-dad5e18a`; G4 **accept** by Alex ze PM, 2026-12-06 | 13.28 (`work/A1-tenancy/state.json`) | not tracked |
| A8 | Fix the intermittent database startup hang | demo-app | designed (intent in `backlog/A8-db-startup-hang.md`, not submitted; runs before A0) | n/a | n/a | n/a | n/a (`fast`, not yet forecast) | n/a |
| A0 | App shell and status page | demo-app | designed (intent in `backlog/A0-app-shell.md`, not submitted; runs after A8) | n/a | n/a | n/a | n/a (forecast $1–3, `fast`) | n/a |
| A9 | Location contact details (stretch) | demo-app | in progress (live run, at last check 2026-12-07: state `spec`, G1 approved, G2 decided, first spec draft failed readiness). Drafted with the `/new-intent` skill. | A9-location-contact | v0 | none yet | 6.60 so far, still running (`work/A9-location-contact/state.json`) | not tracked |
| F1 | Board + change detail | factory | designed | n/a | n/a | n/a | n/a | n/a |
| F2 | Gate pages G1–G4 | factory | designed | n/a | n/a | n/a | n/a | n/a |
| A2 | Jobs and invoices | demo-app | designed | n/a | n/a | n/a | n/a | n/a |
| F3 | Full council | factory | designed | n/a | n/a | n/a | n/a | n/a |
| F4 | Clarify, validation contract, oracle blindness | factory (kernel) | designed | n/a | n/a | n/a | n/a | n/a |
| F17 | Non-functional review (labels, packs, perf smoke, migration reversibility) | factory | designed | n/a | n/a | n/a | n/a | n/a |
| A3 | Royalty parity | demo-app | designed | n/a | n/a | n/a | n/a | n/a |
| F18 | Release control (flags, canary, synthetic traffic, post-release assessment, experiments) | factory | designed | n/a | n/a | n/a | n/a | n/a |
| F5–F16, F19, A4–A7 | see doc 18 §4 (F13–F16: doc 22 §7; F19 twin delegation: doc 14 §7.1). Stretch, and listed with their triggers in [DEFERRED](DEFERRED.md) §2 (F19: §6). | both | designed | n/a | n/a | n/a | n/a | n/a |

## 3. Cost ledger

### 3.1 Design and K0 build session (Claude Code, hand-built)

| Item | Value | Source |
|---|---|---|
| Model spend, design + K0 build session | **$27.03** at the last reading (2026-12-06) | the user's `/cost` output in the Claude Code session |
| Parallel doc agents (design spec, README, deck) | included in the session total | n/a |
| Web research fetches | included in the session total | n/a |
| Factory runs (separate from the session) | see §3.2: A1 $13.28 (done), A9 $6.60 so far | `work/*/state.json` `budget.spentUsd`, `work/*/audit.jsonl` `budget.debit` |
| Human time | not tracked | n/a |

### 3.2 Build phase (from K0 onward, automatic)
Each accepted change appends one row, computed from telemetry (doc 13: M11, M11w, M12):

| Change | Target | Profile | Forecast USD | Actual USD | Waste % | Calls | Loops (spec/build/review) | Human min | Factory ver |
|---|---|---|---|---|---|---|---|---|---|
| A1-tenancy (accepted 2026-12-06) | demo-app | thorough | 6 expected, 10 max (forecast). Budget raised $10 → $20 by a written waiver (Alex ze PM, 2026-12-06) after the spec missed readiness. | 13.28 (13.279957) | n/a | 33 | 2/2/0 | not tracked | v0 |
| A9-location-contact (in progress, not accepted) | demo-app | standard | n/a (cap $15). Budget raised $15 → $30 by a written waiver (Alex ze PM, 2026-12-06) after the council widened scope. | 6.60 so far (6.602137) | n/a | 19 so far | 0/0/0 so far | not tracked | v0 |

Calls are the `budget.debit` events in each change's `audit.jsonl`. Waste % needs the trace scorers (F6). A1 lost one build loop to a timeout from the startup hang (gate run `20261206T131523057Z-20064f40`); it is not yet scored as waste.

### 3.3 Budget vs plan
| Scope | Planned (doc 09) | Actual to date |
|---|---|---|
| Must-ship (K0 + A0–A3 + A8 + F1–F4 + F17–F18) | about $25–50 in model spend, plus a K0 build session (estimate pending). A8, F17 and F18 not yet estimated. | $27.03 for the design + K0 build session (last `/cost` reading), plus $13.28 in factory runs (A1, done) |
| Stretch (F5–F16, A4–A7, A9, Tier B) | not estimated | $6.60 so far (A9, in progress) |

## 4. How this file stays honest
- Once `npm run status` exists, it is generated from the event stores, and a diff check in `check:factory` fails if the file was hand-edited.
- Every "built" row must link gate evidence, meaning a gate run ID and a G4 decision. K0 rows are the one exception and say so (doc 18 §1).
- Costs come only from `agent.call.completed.usd`. Estimates are labelled as forecasts.
