# Implementation status and cost ledger

This doc records **what has actually been built and what it cost**. It is the honest counterpart to the design docs.

- Status values: `designed` (in the docs only), `in progress`, `built` (merged, with gate evidence), `released` (part of a pinned factory release, or deployed for the demo app).
- **K0 exception.** K0 is hand-built outside the factory by design (doc 18 §1). Its rows say `built` because the code exists and its tests pass, but they are **not gate-evidenced**: no factory gate run and no G4 decision stand behind them. Its spec is to be written retroactively through the recover stage once F4 exists (doc 18 §5).
- The plan is for this file to be **generated** from `audit.jsonl`, `telemetry.jsonl`, and `factory/releases/` by `npm run status`, so it can't drift. That command doesn't exist yet ([DEFERRED](DEFERRED.md) §1), so the file is still maintained by hand.

_Last updated: 2026-12-06 (manual)._

## 1. Summary

| Area | Status | Factory version | Evidence |
|---|---|---|---|
| Design documentation | **built** | n/a | 27 docs (00–22 plus status, open questions, glossary, deferred), 23 templates, 1 deck, README, AGENTS.md, DESIGN.md, demo-app/DESIGN.md (55 Markdown files, ~5,500 lines) |
| K0 kernel (engine, runner, seats, gate, CLI gates, benchmark, negative controls) | **built** (hand-built, not gate-evidenced) | v0 (not yet tagged) | `engine/`, `seats/`, `bench/`. `npm run check:factory`: 155 tests pass (last run 2026-12-06), benchmark caught 5/5. |
| Control plane UI | designed | n/a | doc 07, factory backlog F1–F2, F7 |
| PM factory (council, clarify, spec, readiness) | designed | n/a | docs 03, 14, 16, backlog F3–F4 |
| Build factory (worktree, work orders, gate, reviewers) | designed | n/a | docs 12, 14, K0 + F4 |
| Context broker + semantic layer | designed | n/a | doc 17, F5 |
| Metrics dashboard + trace scorers | designed | n/a | doc 13, F6 |
| Org chart + digital twins (suggest only, P28) | built (K0 scope, hand-built, test-evidenced only, not gate-evidenced) | v0 (not yet tagged) | `company-os/org/`, `engine/orchestrator/twins.ts`, `seats/twin.md`, doc 04 §3.1, doc 10 §2.2. 7 tests in `engine/orchestrator/twins.test.ts`. Delegation is F19 (stretch). |
| Company OS vault seed | in progress | n/a | 38 files in `company-os/` (37 drafted plus the constitution), incl. `semantic/`, `policies/`, `context/packs.yaml`, 5 job maps in `customers/jobs/`, 1 synthetic brand overlay, and the org chart in `org/` (10 people, 9 synthetic, doc 10 §2.2). Drafted from the public site, `status: draft`, unreviewed. doc 10 §4 |
| Demo app seed + parity oracle | **built** (hand-built, not gate-evidenced) | n/a | `demo-app/` (server, PGlite with RLS, migration runner, gate scripts, `legacy/` oracle, parity harness). `cd demo-app && npm run check` passes (parity skipped until A3 adds the royalty module). |
| Demo app backlog A0–A7 | A1 in progress, A0 and A2–A7 designed | n/a | doc 08 §3 |
| Delivery Tier B | designed | n/a | doc 15, F8 |

**What runs today:** the K0 CLI (`npm run factory -- new|submit|run|gate|status|resume|verify-audit`), the factory tests, and the demo-app gate. The first live change, A1, is running through K0. Nothing has reached G4, so no row here is gate-evidenced yet. There is no git history.

## 2. Component checklist (updated per change)

| ID | Component | Target | Status | Change ID | Version | Gate evidence | Cost (USD) | Human min |
|---|---|---|---|---|---|---|---|---|
| K0.1 | State machine + file store | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.2 | Policy core (P1, P3–P6, P8) | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.3 | Agent runner (`claude -p`, Q-B1 answered) | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.4 | Seats: fast council, spec writer, builder, reviewer | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.5 | Deterministic gate + diff scan + protected paths | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.6 | CLI gates | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; tests in `npm run check:factory` | n/a | n/a |
| K0.7 | Benchmark seed (5) + negative controls (5) | factory | **built** (hand-built) | n/a (bootstrap) | v0 | not gate-evidenced; benchmark 5/5 in `bench/bench.test.ts` | n/a | n/a |
| K0.8 | Org chart, advisory gate owners, twin seat (suggest only), P28 | factory | built (hand-built, not gate-evidenced) | n/a (bootstrap) | v0 | not gate-evidenced; `npm run check:factory` 164/164 | n/a | n/a |
| A1 | Tenant hierarchy and isolation | demo-app | in progress (live run, G1 approved, in `council` at last check) | A1-tenancy | v0 | none yet | 3.64 at last check, still running (`work/A1-tenancy/state.json`) | not tracked |
| A0 | App shell and status page | demo-app | designed (intent in `backlog/A0-app-shell.md`, not submitted; runs after A1 is accepted) | n/a | n/a | n/a | n/a (forecast $1–3, `fast`) | n/a |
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
| Live A1 run (factory spend, separate from the session) | $3.64 at last check (2026-12-06), still running | `work/A1-tenancy/telemetry.jsonl`, `state.json` `budget.spentUsd` |
| Human time | not tracked | n/a |

### 3.2 Build phase (from K0 onward, automatic)
Each accepted change appends one row, computed from telemetry (doc 13: M11, M11w, M12):

| Change | Target | Profile | Forecast USD | Actual USD | Waste % | Calls | Loops (spec/build/review) | Human min | Factory ver |
|---|---|---|---|---|---|---|---|---|---|
| A1-tenancy (in progress, not accepted) | demo-app | thorough | n/a | 3.64 at last check | n/a | n/a | n/a | not tracked | v0 |

### 3.3 Budget vs plan
| Scope | Planned (doc 09) | Actual to date |
|---|---|---|
| Must-ship (K0 + A0–A3 + F1–F4 + F17–F18) | about $25–50 in model spend, plus a K0 build session (estimate pending). F17 and F18 not yet estimated. | $27.03 for the design + K0 build session (last `/cost` reading), plus $3.64 in factory runs so far (A1, in progress) |
| Stretch (F5–F16, A4–A7, Tier B) | not estimated | n/a |

## 4. How this file stays honest
- Once `npm run status` exists, it is generated from the event stores, and a diff check in `check:factory` fails if the file was hand-edited.
- Every "built" row must link gate evidence, meaning a gate run ID and a G4 decision. K0 rows are the one exception and say so (doc 18 §1).
- Costs come only from `agent.call.completed.usd`. Estimates are labelled as forecasts.
