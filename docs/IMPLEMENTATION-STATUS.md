# Implementation status and cost ledger

This doc records **what has actually been built and what it cost**. It is the honest counterpart to the design docs.

- Status values: `designed` (in the docs only), `in progress`, `built` (merged, with gate evidence), `released` (part of a pinned factory release, or deployed for the demo app).
- From K0 onward, this file is **generated** from `audit.jsonl`, `telemetry.jsonl`, and `factory/releases/` by `npm run status`, so it can't drift. Until then it is maintained by hand.

_Last updated: 2026-12-06 (manual)._

## 1. Summary

| Area | Status | Factory version | Evidence |
|---|---|---|---|
| Design documentation | **built** | n/a | 26 docs (00–22 plus status, open questions, glossary), 23 templates, 1 deck, README, AGENTS.md, DESIGN.md (53 Markdown files, ~5,050 lines) |
| K0 kernel (engine, runner, gate, CLI gates) | designed | n/a | doc 18 §1 |
| Control plane UI | designed | n/a | doc 07, factory backlog F1–F2, F7 |
| PM factory (council, clarify, spec, readiness) | designed | n/a | docs 03, 14, 16, backlog F3–F4 |
| Build factory (worktree, work orders, gate, reviewers) | designed | n/a | docs 12, 14, K0 + F4 |
| Context broker + semantic layer | designed | n/a | doc 17, F5 |
| Metrics dashboard + trace scorers | designed | n/a | doc 13, F6 |
| Company OS vault seed | in progress | n/a | 25 files in `company-os/` (24 drafted plus the constitution, incl. `semantic/` and `context/packs.yaml`), drafted from public site, unreviewed. doc 10 §4 |
| Demo app seed + parity oracle | designed | n/a | doc 08 |
| Demo app backlog A1–A7 | designed | n/a | doc 08 §3 |
| Delivery Tier B | designed | n/a | doc 15, F8 |

**Nothing executable exists yet.** No repo has been initialized, no npm packages are installed, and no agent pipeline has run.

## 2. Component checklist (updated per change)

| ID | Component | Target | Status | Change ID | Version | Gate evidence | Cost (USD) | Human min |
|---|---|---|---|---|---|---|---|---|
| K0.1 | State machine + file store | factory | designed | n/a (bootstrap) | n/a | n/a | n/a | n/a |
| K0.2 | Policy core (P1, P3–P6, P8) | factory | designed | n/a (bootstrap) | n/a | n/a | n/a | n/a |
| K0.3 | Agent runner (`claude -p` or Agent SDK, see Q-B1) | factory | designed | n/a (bootstrap) | n/a | n/a | n/a | n/a |
| K0.4 | Seats: fast council, spec writer, builder, reviewer | factory | designed | n/a (bootstrap) | n/a | n/a | n/a | n/a |
| K0.5 | Deterministic gate + diff scan + protected paths | factory | designed | n/a (bootstrap) | n/a | n/a | n/a | n/a |
| K0.6 | CLI gates | factory | designed | n/a (bootstrap) | n/a | n/a | n/a | n/a |
| K0.7 | Benchmark seed (5) + negative controls (5) | factory | designed | n/a (bootstrap) | n/a | n/a | n/a | n/a |
| A1 | Tenant hierarchy and isolation | demo-app | designed | n/a | n/a | n/a | n/a | n/a |
| F1 | Board + change detail | factory | designed | n/a | n/a | n/a | n/a | n/a |
| F2 | Gate pages G1–G4 | factory | designed | n/a | n/a | n/a | n/a | n/a |
| A2 | Jobs and invoices | demo-app | designed | n/a | n/a | n/a | n/a | n/a |
| F3 | Full council | factory | designed | n/a | n/a | n/a | n/a | n/a |
| F4 | Clarify, validation contract, oracle blindness | factory (kernel) | designed | n/a | n/a | n/a | n/a | n/a |
| F17 | Non-functional review (labels, packs, perf smoke, migration reversibility) | factory | designed | n/a | n/a | n/a | n/a | n/a |
| A3 | Royalty parity | demo-app | designed | n/a | n/a | n/a | n/a | n/a |
| F18 | Release control (flags, canary, synthetic traffic, post-release assessment, experiments) | factory | designed | n/a | n/a | n/a | n/a | n/a |
| F5–F16, A4–A7 | see doc 18 §4 (F13–F16: doc 22 §7) | both | designed | n/a | n/a | n/a | n/a | n/a |

## 3. Cost ledger

### 3.1 Design phase (this Claude Code session, before K0)

| Item | Value | Source |
|---|---|---|
| Model spend, design session | **not yet recorded** | Run `/cost` in the Claude Code session, or check the Anthropic Console usage for the date range, then paste the number here. I can't read my own token bill. |
| Parallel doc agents (design spec, README, deck) | included in the session total | n/a |
| Web research fetches | included in the session total | n/a |
| Human time | not tracked | n/a |

### 3.2 Build phase (from K0 onward, automatic)
Each accepted change appends one row, computed from telemetry (doc 13: M11, M11w, M12):

| Change | Target | Profile | Forecast USD | Actual USD | Waste % | Calls | Loops (spec/build/review) | Human min | Factory ver |
|---|---|---|---|---|---|---|---|---|---|
| n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

### 3.3 Budget vs plan
| Scope | Planned (doc 09) | Actual to date |
|---|---|---|
| Must-ship (K0 + A1–A3 + F1–F4 + F17–F18) | about $25–50 in model spend, plus a K0 build session (estimate pending). F17 and F18 not yet estimated. | $0 in factory runs, with the design session not yet recorded |
| Stretch (F5–F16, A4–A7, Tier B) | not estimated | n/a |

## 4. How this file stays honest
- It is generated from the event stores after K0 (`npm run status`), and a diff check in `check:factory` fails if the file was hand-edited.
- Every "built" row must link gate evidence, meaning a gate run ID and a G4 decision.
- Costs come only from `agent.call.completed.usd`. Estimates are labelled as forecasts.
