# Intent-to-Ship

**A local proof of concept of an AI-native product-management workflow, designed for ServiceMinder.** One PM directs AI agents from a raw request to shipped, verified software, and a human decides at every gate that matters.

> Agents do the creative work. Code owns the process.

---

## Why this exists

- **ServiceMinder is rewriting its platform from scratch.** The target is a TypeScript modular monolith on Postgres, replacing a system that "thousands of franchise locations run their business on today."
- **The hard part is behavior parity, not new code.** Money logic such as royalties and invoices must match the legacy system exactly.
- **Tenancy is non-negotiable.** Portfolio → franchisor → franchisee data must never leak across tenants, which means row-level security on every query.
- **Agents write most of the code and tests.** Engineers specify, decide, and review, and release gates must block bad releases without relying on human review.
- **The PM role asks for exactly this.** Start from the problem, prototype before building, write specs for both humans and agents, own what gets built, and design event tracking. Catch output that is "plausible but wrong," and say "where AI output fails and how you design around it."

## What it is, in 60 seconds

| Part | What it does |
|---|---|
| **Control plane** | A local web app with a kanban board showing every change and its state, gate pages where a human approves, rejects, or resolves trade-offs, and editors for profiles and templates. Jira, Linear, Slack, and GitHub appear as pluggable adapters. |
| **PM factory** | Agent stages that turn an intent into an approved spec: triage, optional planning, a **multi-seat council** (PM, UX, architect, performance/NFR, money-correctness, analytics, skeptic), clarify, then an OpenSpec change checked by a readiness verifier. |
| **Build factory** | It builds the approved spec through **work orders** in an isolated git worktree, runs a **deterministic gate** (tests, parity, tenancy, policy, health ratchet, secret scan), and applies **risk-routed reviewers**. |
| **Demo app + Company OS** | A small franchise-ops REST API (PGlite with row-level security) grown *only* through the factories. Agents get scoped, fresh, provenance-tagged context from a **Company OS** (an Obsidian-style vault in git) through a **semantic and context layer**. The Company OS also holds the org chart (10 people, 9 synthetic) that gate owners and digital twins come from. |

## How a change flows

```mermaid
flowchart LR
  intent --> intake --> G1 --> planning["planning (optional)"] --> council --> G2 --> spec["clarify/spec"] --> G3
  G3 --> build --> verify --> review --> G4 --> retro --> release["release (canary)"] --> learn["learn (always for features)"] --> G5["G5 (always for features)"] --> done
  verify -- "fail (capped loop)" --> build
  review -- "blocking (capped loop)" --> build
  build -. "budget/loop cap" .-> blocked
  verify -. "budget/loop cap" .-> blocked
  review -. "budget/loop cap" .-> blocked
```

| Stage | One line |
|---|---|
| **Intent** | The PM states the problem, who is affected, evidence, and out of scope, from a configurable template. |
| **Intake** | The triage agent classifies the change, sets labels (`money`, `tenancy`), estimates complexity, and **forecasts cost**. |
| **G1 Framing** | The human approves the problem and profile, or sends it back for revision. |
| **Planning** (optional) | Splits a large intent into ordered slices, with unknowns first and an optional throwaway prototype. |
| **Council** | Round 1 fans out so each seat writes independently. Later rounds are moderated, and only seats with objections speak. |
| **G2 Trade-offs** | The human decides each unresolved disagreement from cards that show the options side by side. |
| **Clarify / Spec** | Ambiguities are resolved. Then the OpenSpec proposal, delta specs, design, and work orders are written, along with a **validation contract**. |
| **G3 Spec freeze** | The human approves the spec, the design, the work orders, and the executable acceptance checks together. |
| **Build / Verify / Review** | The builder implements against protected checks. Code runs the gate, and the author never reviews its own work. |
| **G4 Acceptance** | The human checks each scenario against its evidence. Unexercised scenarios show as UNVERIFIED. |
| **Retro** | Proposes tuning edits to context, templates, seats, and evals, and each proposal must pass the factory benchmark. |
| **Release** | Tier A merges to `main`. Tier B rolls out locally through CI to staging and then prod. |
| **Release / learn / G5 Outcome** | Feature changes release through a canary behind a flag. After the learn window the engine computes a post-release assessment, and the human decides to keep, iterate, roll back, or cancel. Optional for bug fixes and chores. |

At every gate the brief lists the gate's owners from the org chart (`company-os/org/`) and, for owners who consented and have history, what their digital twin predicts they would decide. The prediction is a suggestion only (P28, [doc 04 §3.1](docs/04-workflow-state-machine.md)).

## What makes it different

1. **A deterministic engine owns state.** Agents produce artifacts, and only code moves a change between states, applies policies, and enforces budgets and loop caps.
2. **Validation contract first.** Acceptance checks are written from the scenarios *before* the build, by a separate validator. They must fail beforehand (no vacuous checks) and are protected afterwards.
3. **Oracle blindness.** The builder can't read the legacy parity fixtures. Failures report a typed mismatch, never the expected value, so the builder can't copy the answer.
4. **Unexercised means unverified.** A scenario without executed evidence from the final build blocks acceptance.
5. **The author never reviews its own work.** Reviewers and verifiers use a different model or seat lineage from the author. Handoff records are re-verified, not trusted.
6. **Configurable per intent.** Each change has a profile covering cost, speed, council depth, planning, model routing, and QoS, plus versioned templates for every document.
7. **Semantic and context layer.** Each business metric has one definition, and agents get context packs scoped to their seat, with freshness, provenance, and policy attached.
8. **Autonomy ladder.** Human involvement drops per area only on evidence, demotes automatically on escaped defects, and is never relaxed for money or tenancy.
9. **Metrics with counter-metrics.** Every core metric is computed from events and paired with a guardrail, so speed can't be bought with quality.
10. **Non-functional review and release control.** Privacy, security, accessibility, performance, and resilience get the same label → seat → reviewer → deterministic check treatment as money (designed; in K0 labels do not add seats yet, see P23 in [DEFERRED](docs/DEFERRED.md)). Every feature change ships behind a flag, releases through a canary, and is judged by a post-release assessment at G5.
11. **Full delivery path, locally.** Optional Tier B uses Forgejo, Actions CI, k3d, Argo CD, Prometheus, and Alertmanager, so DORA lead time, change failure rate, and MTTR are real numbers.
12. **The factory learns its humans.** An org chart in the Company OS says who owns which gate. Each owner who consents gets a digital twin built from their own past gate decisions, and the gate brief shows "We think <name>'s twin would say: …". Twins only advise. The human always decides (P28), and the agreement rate is measured before any delegation is considered.

## Configurable per intent

| Dimension | Examples |
|---|---|
| Cost | `budget.maxUsd`, per-call cap, `onThreshold: pause \| degrade` |
| Speed | `fast \| balanced \| thorough`, parallelism, SLA per state |
| Discussion depth | council seats, `maxRounds` (0–3), early stop on consensus |
| Planning | on or off, max slices, throwaway prototype |
| Complexity → models | Every preset is Opus-only today: all tiers (low, medium, high, critical) map to `opus` and the allowlist is `[opus]`. Routing tiers to other models, and per-seat overrides, are configuration options that are not in use ([DEFERRED](docs/DEFERRED.md)). |
| QoS | readiness threshold, loop caps, reviewer breadth, G2 policy |
| Templates | `id@version` per artifact, or template sets. Design systems are pinned too (`DESIGN.md@1`, `demo-app/DESIGN.md@1`). |
| Learning loop / delivery | retro, learn window (on by default in `standard` and `thorough`), delivery tier A or B |
| Release | flag required or optional, flag max age, experiments on or off |
| People | `twins.enabled`: show digital-twin suggestions at gates (on in all presets) |

Presets are `fast`, `standard`, and `thorough`, with per-field overrides. Policy rules P1–P28 always win over profile settings ([doc 04](docs/04-workflow-state-machine.md), [doc 05](docs/05-work-profiles.md)).

## Metrics

**North star:** accepted changes per week that, 30 days later, have no revert, no hotfix, and no escaped defect.

| ID | Headline metric |
|---|---|
| M1 | Unplanned human touches per accepted change |
| M2 | Acceptance rate (pending shown separately) |
| M4 | Lead time from intent to acceptance, p50 and p90 |
| M7b | Escape rate (defects found after acceptance) |
| M8 | Spec defect rate (the "ambiguity tax") |
| M11 | Cost per accepted change |

Full definitions, formulas, events, and counter-metrics are in [doc 13](docs/13-metrics.md).

## Run locally

The K0 kernel runs today from the CLI. The control plane and Tier B are planned, not built yet. You need Node 23.6+, git, and the `claude` CLI logged in. Model calls go to Anthropic through headless `claude -p`; everything else (state, artifacts, app) runs on your machine.

```bash
npm install && npm run check:factory       # engine, seat, twin, and benchmark tests (no model calls)
cd demo-app && npm run check               # the demo-app gate
```

### Run a change, step by step

In Claude Code you can use the `/new-intent` skill (`.claude/skills/new-intent/`), which drafts the intent with you and walks these steps. By hand:

| Step | Command | What happens |
|---|---|---|
| 1. Write the intent | copy `backlog/A0-app-shell.md` to `backlog/<id>-<slug>.md` | Frontmatter: `template: intent@1`, `target: demo-app` or `factory`, `profile: fast\|standard\|thorough`, `labels: [...]`, optional `overrides: {"budget": {"maxUsd": 10}}` (inline JSON only). Sections required: Problem, Who is affected, Evidence, Out of scope ([template](templates/intent.md)). |
| 2. Create | `npm run factory -- new backlog/<file>.md --by "<you>"` | Validates the intent, snapshots the profile, creates `work/<id>/` in `draft`. |
| 3. Submit | `npm run factory -- submit <id> --by "<you>"` | `draft` → `intake`. |
| 4. Try it for free | `npm run factory -- run <id> --dry-run` | Canned $0 seat outputs in a temp copy. Optional. |
| 5. Run | `npm run factory -- run <id>` | Runs agent stages until the change waits at a gate, blocks, or is done. Prints the gate brief, including gate owners and twin suggestions. |
| 6. Decide gates | `npm run factory -- gate <id> <gate> <decision> --by "<you>" [--notes "..."]` | Gates by name: `framing` (approve, revise, reject), `trade-offs` (decided, with `--choice S-1=<option>` per open item), `spec-freeze` (approve, revise), `acceptance` (accept, reject_to_build, reject_to_spec). Then `run` again. |
| 7. If blocked | `npm run factory -- status <id>` | Budget pause: `budget <id> --max <usd> --by "<you>" --reason "..."`. Loop cap: `loops <id> --kind build --to <n> --by "<you>" --reason "..."` (never above the P3 hard max). Then `resume <id> --by "<you>" [--notes "..."]`. Notes are passed to later seats as binding PM notes (`note <id> --by "<you>" --notes "..."` adds one any time). |
| 7a. Other fixes | see [doc 04 §2.1](docs/04-workflow-state-machine.md) | A frozen test must change: `amend <id> --path <test> --by "<you>" --reason "..."`. Main moved on: `sync <id> --by "<you>" [--keep-conflicts]`. The frozen spec is wrong: `respec <id> --by "<you>" --reason "..."` (`blocked` → `spec`, then G3 again). Refresh twin suggestions at a gate: `twins <id>`. Recreate a rejected change from a fixed intent: `new <file> --id <new-id>`. |
| 8. Check | `npm run factory -- verify-audit <id>` | Verifies the hash-chained audit log. |

After `acceptance accept`, the change is merged into your local main branch and its OpenSpec change is archived. Each run's cost is in `status` and in `work/<id>/audit.jsonl`. Never edit `work/` by hand: only the engine changes state.

```bash
# Planned: Tier A control plane
npm run control-plane                      # → http://localhost:4400

# Planned: Tier B, full delivery path, Docker via Colima
make stack-up                              # Forgejo + CI runner + k3d + Argo CD + Prometheus
```

## Status

**The K0 kernel is built by hand** (engine, runner, seats, gate, CLI gates, benchmark, negative controls), with the demo-app seed and parity oracle. The first live change, A1 (tenant hierarchy and isolation), was accepted at G4 on 2026-12-06 and merged, at a real cost of $13.28. A9 (location contact details) is in progress. `npm run check:factory` runs 193 tests with no model calls. See [implementation status](docs/IMPLEMENTATION-STATUS.md) for what exists and [deferred items](docs/DEFERRED.md) for what we chose not to build yet. The factory will build itself after a minimal hand-built kernel ([doc 18](docs/18-self-hosting-factory.md)). The build plan, cost estimate (about $25–50 for the must-ship scope), and submission package are in [doc 09](docs/09-implementation-plan.md).

## Doc map

| # | Doc | Purpose |
|---|---|---|
| 00 | [Factory design spec](docs/00-factory-design-spec.md) | The whole design in one place |
| 01 | [Context and research](docs/01-context-research.md) | ServiceMinder's challenges and the sources and patterns we borrow from |
| 02 | [Product spec](docs/02-product-spec.md) | Problem, users, scope, functional requirements and NFRs, acceptance |
| 03 | [Architecture and design](docs/03-architecture-design.md) | Components, design decisions, agent runner, seats, council protocol |
| 04 | [Workflow state machine](docs/04-workflow-state-machine.md) | States, transitions, gates, policy rules P1–P28 |
| 05 | [Work profiles](docs/05-work-profiles.md) | Per-intent configuration, presets, degrade ladder, cost forecast |
| 06 | [Templates](docs/06-templates.md) | Configurable, versioned intent and artifact templates |
| 07 | [Control plane UI](docs/07-control-plane-ui.md) | Board, gate pages, editors, integrations, API |
| 08 | [Demo app and backlog](docs/08-demo-app-and-backlog.md) | Franchise-ops app, domain model, the 7-item backlog |
| 09 | [Implementation plan](docs/09-implementation-plan.md) | Phases, cost estimate, risks, submission package |
| 10 | [Company OS](docs/10-company-os.md) | Obsidian vault in git: elements, job maps, org chart and digital twins, hygiene, POC seed |
| 11 | [PM operating model](docs/11-pm-operating-model.md) | Outcome over throughput, retro and learn, evidence requirements |
| 12 | [Governance and traceability](docs/12-governance-traceability.md) | Work orders, policy packs, legacy intent recovery, traceability matrix, non-functional review, release control (flags, canary, experiments) |
| 13 | [Metrics catalog](docs/13-metrics.md) | Metric hierarchy, core metrics, reporting rules, playbook, trace scorers |
| 14 | [Validation, handoffs, autonomy](docs/14-validation-handoffs-autonomy.md) | Validation contract, handoffs, parallelism, autonomy ladder, self-tests |
| 15 | [Local delivery stack](docs/15-local-delivery-stack.md) | Tier B: commit → CI → staging → prod → incident → recovery |
| 16 | [SDD concept coverage](docs/16-sdd-concept-coverage.md) | Spec-anchored position, clarify, constitution, right-sizing |
| 17 | [Semantic and context layer](docs/17-semantic-and-context-layer.md) | Metric definitions, context broker (MCP), context graph |
| 18 | [Self-hosting factory](docs/18-self-hosting-factory.md) | Factory as its own first target: K0 kernel, build with N and ship N+1, two targets, combined backlog |
| 19 | [Scoring and prioritization](docs/19-scoring-prioritization.md) | Pluggable sizing and prioritization models (ICE, RICE, PIE, WSJF, MoSCoW, Kano, CD3, custom), ranking policy, calibration |
| 20 | [Work hierarchy](docs/20-work-hierarchy.md) | Themes → epics → features → stories → tasks, plus bugs, spikes, and enablers. Configurable, with rollups and adapter mapping. |
| 21 | [Incident management](docs/21-incident-management.md) | Incident lifecycle for the app and the factory: mitigate first, investigator seat, runbooks, freeze, postmortem → changes |
| 22 | [Operating cadence and integration](docs/22-operating-cadence-and-integration.md) | Inbound triggers from Slack, Linear, and GitHub, 24×7 night shift with a morning gate queue, live context, curated capabilities, DPMO |
| — | [Implementation status](docs/IMPLEMENTATION-STATUS.md) | What is actually built, and the cost ledger |
| — | [Open questions](docs/OPEN-QUESTIONS.md) | Unresolved decisions about factory development, by area |
| — | [Deferred items](docs/DEFERRED.md) | Everything intentionally deferred, with the reason and the trigger to revisit |
| — | [Glossary](docs/GLOSSARY.md) | Domain, factory, and metric terms |
| — | [Slide deck](deck/intent-to-ship.md) | The pitch as slides (Marp Markdown), from the problem to the plan, simple to complex. The editable `.pptx` is pending regeneration; the previous deck is in `deck/archive/`. |
| — | [AGENTS.md](AGENTS.md) | Instructions for AI agents working in this repo |
| — | [DESIGN.md](DESIGN.md) | Visual design system for the control plane UI (versioned, pinned per change) |
| — | [demo-app/DESIGN.md](demo-app/DESIGN.md) | Design system for the demo app's product UI, plus per-franchisor brand overlays in `company-os/brands/` |

**Templates** ([`templates/`](templates/)):
[intent](templates/intent.md) ·
[triage](templates/triage.md) ·
[plan](templates/plan.md) ·
[council-position](templates/council-position.md) ·
[council-log](templates/council-log.md) ·
[decision-card](templates/decision-card.md) ·
[openspec-extensions](templates/openspec-extensions.md) ·
[readiness-rubric](templates/readiness-rubric.md) ·
[work-order](templates/work-order.md) ·
[handoff](templates/handoff.md) ·
[review-finding](templates/review-finding.md) ·
[acceptance](templates/acceptance.md) ·
[retro](templates/retro.md) ·
[decision-record](templates/decision-record.md) ·
[scoring-card](templates/scoring-card.md) ·
[theme](templates/theme.md) ·
[epic](templates/epic.md) ·
[bug](templates/bug.md) ·
[incident](templates/incident.md) ·
[postmortem](templates/postmortem.md) ·
[runbook](templates/runbook.md) ·
[experiment](templates/experiment.md) ·
[outcome-review](templates/outcome-review.md)

## Sources

Every borrowed idea and what we left out is listed in [doc 01 §2](docs/01-context-research.md). The sources include OpenSpec, BMAD, cbeeswax/software-factory, ClickHouse Loom, NTT DATA AIVista, Opsera, Factory.ai, prompt2bot, Warp, GitLab, specdriven.ai, Böckeler (martinfowler.com), and DataHub.
