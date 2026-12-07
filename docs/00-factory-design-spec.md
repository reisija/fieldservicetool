# 00. Factory design spec (consolidated)

This is the single document that explains the whole Intent-to-Ship factory. It synthesizes docs 02–17 and the [Glossary](GLOSSARY.md). Where this doc and a source doc disagree, **the source doc wins**. Each section links to the doc that owns the detail.

---

## 1. Purpose and scope

- **What:** a local, governed software factory in which one PM directs AI agents from a raw intent to shipped, verified, observed code, with humans deciding at explicit gates. "Agents do the creative work; code owns the process."
- **SDD level:** **spec-anchored** (doc 16 §1). Specs come before code and persist as living truth in OpenSpec. Code stays reviewable and editable, and we are not spec-as-source.
- **ServiceMinder context:** a 14-year-old franchise-operations platform, rebuilt from scratch as a TypeScript modular monolith on Postgres. The hard parts are behavior parity, tenancy (RLS), and money logic. Agents write most code, and specs must be precise enough for agents to build and test against (doc 01 §1).
- **Runs locally:** Node, files, and git, plus PGlite. Model calls go to Anthropic through headless `claude -p`. An optional delivery Tier B adds Docker-based CI/CD and observability (doc 15).
- **Proves:** the PM skills the posting asks for (doc 01 §1 table): problem framing, prototypes, specs for humans and agents, owning correctness, designing event tracking, defining success before shipping, and designing around AI failure modes.

---

## 2. System overview

```mermaid
flowchart TD
  H["Humans (PM, engineer, reviewer)<br/>kanban · gates G1–G5, R1 · mini-gates · profiles · templates · metrics · adapters"]
  CP["CONTROL PLANE (web)<br/>Board · Change detail · Gate pages · New intent · Profiles · Templates · Integrations · Factory dashboard"]
  WE["WORKFLOW ENGINE (deterministic Node)<br/>state machine · policy rules P1–P28 · budget ledger + forecast + degrade ladder · loop caps · scheduler<br/>autonomy ladder · audit/telemetry/trace stores · adapters (local-kanban; Jira/Linear/Slack/GitHub stubs)"]
  PMF["PM FACTORY<br/>triage · recover · planner · council (7)<br/>clarify · spec writer · validator · readiness"]
  BF["BUILD FACTORY<br/>builder (git worktree, serial work orders)<br/>QA validator · reviewers (risk-routed) · retro · learn"]
  GR["GATE RUNNER (code)<br/>tests · validation contract · parity (P9)<br/>tenancy · policy packs · health ratchet (P13)<br/>scope · secret scan"]
  DEL["DELIVERY<br/>Tier A: merge = release<br/>Tier B: Forgejo + CI → k3d staging/prod (Argo CD) → Prom/Alertmanager"]
  AR["AGENT RUNNER<br/>one fresh claude -p per call (model, schema, budget, tools per seat)"]
  CB["CONTEXT BROKER (MCP)<br/>context_pack · lookup_term · rules_for · lineage<br/>freshness · may · workflow_state (scoped, fresh, cited)"]
  SL["SEMANTIC LAYER<br/>company-os/semantic/ metrics.yaml · entities.yaml<br/>dimensions.yaml · factory-metrics.yaml"]
  FD["FOUNDATION (governed metadata)<br/>company-os/ (Obsidian vault: constitution, strategy, customers, domain rules, decisions, policies, autonomy)<br/>openspec/ (specs + changes) · templates/ · profiles/ · seats/ · work/&lt;id&gt;/ · git history · code index<br/>→ compiled to context/graph.json"]
  CP -- "REST + SSE (localhost:4400)" --> H
  WE --> CP
  WE -- "stage handlers" --> PMF
  WE -- "stage handlers" --> BF
  WE -- "deterministic checks" --> GR
  WE -- "webhooks (Tier B)" --> DEL
  PMF --> AR
  BF --> AR
  AR --> CB
  CB <--> SL
  FD --> CB
  FD --> SL
```

Component ownership: doc 03 §1, doc 15 §3, doc 17 §2.

---

## 3. Core principles

| # | Principle | Enforced by | Source |
|---|---|---|---|
| 1 | **Agents create, code owns the process.** Agents return artifacts. Only the engine transitions state. | P1. Gates and loop caps live in code. | doc 03 DesDcsn1, doc 04 §4 |
| 2 | **The author is not the reviewer.** A verifier never shares the author's model and seat lineage. | P8 | doc 04, doc 14 §6 |
| 3 | **An unexercised path is unverified.** A scenario without executed evidence from the final build blocks G4. | P15, QA validator | doc 14 §2 |
| 4 | **Validation contract first.** Acceptance checks are written from scenarios before the build, must fail first, and are protected after G3. | P16, P10 | doc 14 §1 |
| 5 | **Primary objective plus subordinate constraints.** The objective is accepted scenarios. *How* it's reached is constrained mechanically by the health ratchet, net-LOC discipline, test integrity, and budget. | P13, P10, P4, P14 | doc 13 §0 |
| 6 | **Foundation first.** Context and semantic layers only serve what the governed foundation holds. Gaps become foundation edits through a change. | C4, retro | doc 17 §1, §4 |
| 7 | **Abstain rather than guess.** Missing information goes to the PM, not into the code. | P11, decision-needed routing | doc 04, doc 14 §4 |
| 8 | **Outcome over throughput.** The unit of value is an accepted change, never PRs, lines of code, or tool usage. | Metrics rules, G5 | doc 11, doc 13 |
| 9 | **Right-size the process.** Profiles, the fast lane, and spec size budgets mean a bug fix never becomes 16 acceptance criteria. | Profiles, readiness blocking checks | doc 05, doc 16 §5 |
| 10 | **Humans approve irreversible actions.** G3, G4, and R1 (for money and tenancy) are never automatic. | P5, P2, autonomy ladder | doc 04, doc 14 §7, doc 15 §4 |

---

## 4. Lifecycle, end to end

States are in order. Optional states are marked (opt). Board columns are in doc 04 §1 and doc 07 §1.

| # | Stage / state | Pattern | Seats (default model) | Inputs (context pack) | Outputs (template) | Exit / gate criteria | Policies |
|---|---|---|---|---|---|---|---|
| 0 | `draft` | human | PM | intent template, profile presets | `intent@v` (with `target: factory \| demo-app`) | passes template field validation → `submit` | `factory-kernel` label if kernel paths are touched (§15) |
| 1 | `intake` | handoff (fast lane / full depth) | triage (opus) | intent, constitution, PRODUCT, glossary | `triage@v`, cost forecast | always → G1. Quality below 60 recommends revise. | profile auto-suggest |
| 2 | **G1 Framing** | gate | human | triage, forecast range, profile editor | gate record | approve / revise (→ intake) / reject | P7 audit sampling |
| 3 | `recover` (opt; `legacy` / `data-migration` labels) | sequential | recovery seat (opus) | `domain/legacy/*`, legacy code and fixtures | recovered-intent doc | reviewed at **G1-recover** before the council | C2 freshness |
| 4 | `planning` (opt; `planning.enabled`) | sequential | planner (opus) | intent, backlog, decisions, roadmap | `plan@v` (slices, prototype) | single slice → council. Multiple slices → children in `draft`, parent `blocked(waiting-children)`. | parallelism rules (doc 14 §5) |
| 5 | `council` round 1 | **fan-out** | PM (opus), UX (opus), architect (opus), performance/NFR (opus), money (opus), analytics (opus), skeptic (opus), plus privacy (opus) and security (opus) by label (P23; deferred in K0, see Profiles below) | per-seat pack (C1) | `council-position@v` ×N | all positions returned | seat budgets |
| 6 | `council` rounds 2–N | **group chat with manager** | seats with open objections only. PM synthesizes. | council log, open items | `council-log@v` | consensus (`open[]` empty) or round cap | `council.maxRounds`, early stop |
| 7 | **G2 Trade-offs** | gate (skippable per profile) | human | `decision-card@v` per open item | decisions | all items resolved | P2 (mandatory for money/tenancy), P7 |
| 8 | `spec`: draft | sequential | spec writer (opus) | council log, G2 decisions, rules, semantic IDs | OpenSpec proposal, delta specs, design, tasks, `work-order@v` | n/a | S1 semantic references |
| 9 | `spec`: **clarify** | generator-verifier | skeptic in clarify mode (opus) | proposal, specs, glossary, rules | `## Clarifications` (Q/A/source/date) | each ambiguity answered from Company OS or asked as a PM mini-gate | P11 |
| 10 | `spec`: validation contract | sequential | validator (opus, ≠ builder model) | scenarios | acceptance tests and QA flows tagged with scenario IDs | every check fails against the current code (none `vacuous`) | P16, P8 |
| 11 | `spec`: **readiness** | generator-verifier (LLM + rubric) | readiness verifier (opus) | spec, `readiness-rubric@v` | score and gaps | score ≥ `qos.readinessThreshold` **and** blocking checks pass. Fail → spec (≤ cap). | P3 caps (spec ≤ 4) |
| 12 | **G3 Spec freeze** | gate | human (PM + engineer jointly) | delta specs, design, work orders, validation contract, events and metrics | gate record | approve / revise (→ spec) | P5 (never auto), P2 |
| 13 | `build` | sequential, **serial work orders** | builder (opus) | work order, spec slice, code, constitution (no oracle) | code + unit tests in worktree, `handoff@v` | handoff written per work order | P9, P10, P12, allowed paths |
| 14 | `verify` | **generator-verifier, verifier = code** | gate runner | worktree, base commit | typed verdicts | all pass → review. Fail → build (≤ cap) or blocked. | P6, P9, P10, P13, P17, P23, P25, policy packs |
| 15 | `review` | **fan-out by risk** | reviewers (opus, ≠ author seat, P8), QA validator (opus), skeptic | diff, spec, running app | `review-finding@v`, evidence (api-trace, screenshot) | no blocking findings → G4. Blocking → build (≤ cap). | P8, P15, P2 and P23 mandatory reviewers |
| 16 | **G4 Acceptance** | gate | human | `acceptance@v`: scenarios + evidence, gate results, reviews, cost | merge, OpenSpec archive, `decision-record@v` | accept → retro. Reject → build or spec. | P5, P15, traceability gaps block |
| 17 | `retro` | sequential | retro seat (opus) | the change's audit, telemetry, traces | `retro@v` tuning proposals → linked `fast` changes | proposals written | benchmark before adoption (doc 14 §9) |
| 18 | Tier A: `released` | holding | n/a | n/a | n/a | window elapsed → learn, or done | n/a |
| 18b | Tier B: `merged` → `staging` → **R1 Release** → `released` | **event-driven** (webhooks) | QA validator against staging | PR, CI, Argo CD, smoke results | deploy events | canary passes, healthy prod sync = released. R1 needs ops readiness (doc 15 §10). | P2 (R1 human for money/tenancy), P23, P27, autonomy level |
| 19 | `learn` (default on; always for feature changes) | sequential | learn seat (opus) explains, engine computes | success metric (semantic ID), guardrails, canary record, telemetry after `learn.windowDays` | `outcome-review@v` (+ `experiment@v`) | → G5 | P26, P27 |
| 20 | **G5 Outcome** (mandatory for feature changes) | gate | human | post-release assessment (doc 11 §3.1) | keep / iterate / roll back / cancel | iterate, roll back, and cancel create linked changes | P27 |
| 21 | `done` / `rejected` | terminal | n/a | n/a | n/a | n/a | n/a |
| any | `blocked` | holding | human | cause (budget, loop cap, error, policy) | n/a | resume / raise budget or loop cap (with reason) / respec back to spec if blocked from build, verify or review (with reason) / reject | P4, P14, P6 |

Transition table: doc 04 §2, extended by doc 11 §3 (retro, learn, G5), doc 12 §6 (recover), doc 14 (validation contract, QA), doc 15 §4 (Tier B states), and doc 16 §3 (clarify).

---

## 5. Agent runner and seat catalog

**One process per agent call** (doc 03 DesDcsn2, §4):

```
claude -p "<rendered prompt>"
  --model <tier/seat route>   --fallback-model <fallback>
  --output-format json        # result + usage + total_cost_usd → ledger
  --json-schema <seat schema> # typed output incl. abstain:{reason,question}
  --max-budget-usd <perCallMaxUsd>
  --allowedTools <seat allowlist>   --permission-mode <seat mode>
  --mcp-config <context broker>     --no-session-persistence
  (cwd = work dir | worktree)
```

The prompt is assembled from: the constitution (first, which also helps prompt caching), then the seat prompt (`seats/<seat>.md`), the template to fill (`id@version`), the context pack from the broker, and the output contract. Every call is recorded with model, tokens, USD, duration, exit status, prompt hash, and outcome (`used` or `discarded`, backfilled later).

| Seat | Default model | Tools | Writes |
|---|---|---|---|
| triage | opus | Read, Grep, Glob | nothing (JSON) |
| recovery | opus | Read, Grep, Glob | recovered-intent doc |
| planner | opus | read-only | plan |
| PM / UX / architect / performance / money / analytics / skeptic | opus | read-only + broker | positions, council log (PM) |
| privacy / security (by label, P23; in K0 only when the profile or `overrides` lists them) | opus | read-only + broker | positions |
| spec writer | opus | read + Write to `openspec/changes/<id>/` | OpenSpec change, work orders |
| validator | opus (≠ builder) | read + Write to acceptance test and QA paths | validation contract |
| readiness verifier | opus | read-only | score and gaps |
| builder | opus | Read, Edit, Write, `Bash(npm test…)` in worktree only, `acceptEdits` | code, unit tests, handoff |
| reviewers (code, qa, security, privacy, tenancy, money, ux, accessibility, architecture, performance) | opus (≠ author) | read-only | findings |
| QA validator | opus | run app, headless browser, read | evidence |
| retro / learn | opus | read-only | proposals / outcome |
| trace scorers | ≠ author model | read traces | pass / fail / n/a |
| twin (per gate owner with consent and history, doc 04 §3.1) | opus | none (input built by the engine) | suggested decision, rationale, confidence, cited decisions (advisory, P28) |

**Models in K0.** Every default above is `opus`: all profiles are Opus-only (tiers all `opus`, allowlist `[opus]`, doc 05 §2). Routing seats to other models is a configuration option that is not in use ([DEFERRED](DEFERRED.md) §1). Where a row says ≠ author or ≠ builder, K0 meets it by seat lineage (P8), since builder and reviewer share one model.

Routing by role (doc 14 §6): judgment seats use opus, workers use cost-efficient models, and validators are thorough and skeptical. Models are evaluated in their roles (DiagMtrc2).

---

## 6. Council protocol (doc 03 §5, doc 01 §3)

1. **Round 1, fan-out:** every active seat runs in parallel on its own pack and returns `{position ≤150 words, concerns[severity, evidence], requirements[], proposals[], objections[], confidence}`. No seat sees the others, which avoids anchoring.
2. **Synthesis:** the PM seat writes `agreed[]` and `open[]`. Each open item has options and the seats that hold them, and requirements are collected with their type (functional, NFR, UX, data, analytics).
3. **Rounds 2–N, moderated:** only seats holding open objections are re-invoked, with the log and their specific items. The council stops on consensus or at `council.maxRounds`. **Low-confidence consensus still escalates** (doc 05 §5).
4. **Escalation:** the remaining open items become G2 decision cards. If the profile allows skipping G2 on consensus, P2 (money and tenancy) and P7 (20% audit) can still force it.
5. **Synthetic personas** in the UX seat are labelled as hypotheses to validate with real customers (doc 10 §2).

---

## 7. Spec and validation

| Element | Rule | Source |
|---|---|---|
| OpenSpec change | `proposal.md` (Why, What changes, Impact, Success metric, Out of scope, **Clarifications**), delta `specs/` with WHEN/THEN scenarios and an **Evidence** line, `design.md` (Context, Decisions, Data model, API, **Integration points**, NFRs, Tenancy, Money correctness, Events, Risks and rollback, Alternatives rejected, plus conditional Data inventory, Threat model, UX states, NFR targets, Rollback plan, Rollout, Experiment), `tasks.md` | `templates/openspec-extensions.md` |
| Stable IDs | intent `I-n`, requirement `R-n.m`, scenario `S-n.m.k`, work order `WO-n-kk`, decision `D-nnnn` | doc 12 §2 |
| Clarify | Ambiguity categories: empty states, errors, permissions and tenancy, boundaries, concurrency, rounding, periods and time zones, undefined terms. Each is answered with a citation or asked to the PM. | doc 16 §3 |
| Semantic references | Success metrics and business quantities in events must use semantic IDs (S1) | doc 17 §3 |
| Readiness rubric | 10 weighted criteria (100 points) plus **blocking checks**: clarifications closed, right-sized, functional/technical separation. `money` and `tenancy` require full marks on criteria 6 and 5. NFR targets and label-required sections are blocking (P24). | `templates/readiness-rubric.md` |
| Size budget | low ≤ 2 requirements / 5 scenarios, medium ≤ 5 / 15, high or critical ≤ 10 / 40. Over budget means "split or justify." | doc 16 §5 |
| Validation contract | The validator writes acceptance tests (`demo-app/test/acceptance/<change>/`) and QA flows (`qa/<change>/`), tagged by scenario. They must fail first, are approved at G3, and are protected afterwards. A builder that disagrees must abstain. | doc 14 §1 |
| Work orders | YAML with `traces_to`, `acceptance_criteria`, `dependencies`, `out_of_scope`, `owner`, `allowed_paths`, `protected_paths`, `policies`, `evidence`, `estimate` (S or M; L must be split), and `expected_diff_lines` | doc 12 §3, `templates/work-order.md` |
| G3 review surface | Only the delta specs, the executable validation contract, and a one-screen summary, which keeps markdown review from overloading the PM | doc 16 §6 |

---

## 8. Build loop

1. **Isolation:** each change runs in its own git worktree. The builder's cwd is the worktree.
2. **Serial work orders** in dependency order, each with a small fresh context. Read-only work (reviews, scorers, research) runs in parallel (doc 14 §5).
3. **Deterministic gate** (`npm run check` plus engine checks). Each check returns a **typed verdict**:

| Check | Verdicts | Policy |
|---|---|---|
| unit and acceptance tests | pass / fail(test id) / `vacuous` | P16 |
| parity oracle | `mismatch-rounding`, `mismatch-sign`, `missing-line`, `extra-line`, never the expected value | P9 |
| locked scenarios | `regression` | P10 |
| tenancy leak suite, policy packs | `policy.violation(rule)` | P2, doc 12 §4 |
| non-functional checks: classification tags, `npm audit`, token lint, perf smoke (p95 vs budget and base), migration up → down → up, flag registration | `policy.violation(rule)` | P23, P25, doc 14 §11 |
| health ratchet | `health-regression(lint, type, dup, complexity)` | P13 |
| scope and size | `scope-violation`, oversize diff (> 2× expected) flagged | doc 12 §3, doc 16 §5 |
| secret scan | `blocked` (no retry) | P6 |
| handoff re-verification | `handoff.mismatch` | P17 |

4. **Retries:** each retry gets the attempt history (P12), and a repeated diff hash goes to blocked. Failures are classified as `implementation` (back to the builder) or **`decision-needed`** (a PM mini-gate that doesn't consume a build loop) (doc 14 §4).
5. **After any corrective change, all relevant acceptance checks re-run.** No earlier success is carried forward (doc 14 §3).
6. **Reviewers** are routed by labels and risk. `money` and `tenancy` add mandatory reviewers. The QA validator exercises user paths, including failure paths, against an isolated PGlite with seed data, and records evidence (doc 14 §2).
7. **Handoff record** per run: work orders, commands with exit codes, discoveries, assumptions (each counts as a spec defect), procedure followed, checks not run (`templates/handoff.md`).
8. **Loop caps** come from the profile and are clamped by P3: spec ≤ 4, build ≤ 5, review ≤ 3. Budget exhaustion goes to blocked and asks to "simplify the spec or code" (P14).

---

## 9. Governance

### Policy rules (non-overridable; doc 04 §4)
| Rule | One line |
|---|---|
| P1 | Agents never transition state. Only the engine does. |
| P2 | `money` / `tenancy` labels make G2, G3, G4, the matching reviewers, and the parity and leak gates mandatory. R1 is human in Tier B. |
| P3 | Loop caps have hard maximums: spec 4, build 5, review 3 |
| P4 | Budget hard ceiling = maxUsd × 1.25 → blocked |
| P5 | G3 and G4 are never auto-approved |
| P6 | A secret-scan failure always blocks, with no retry |
| P7 | 20% of changes that would skip G2 are forced through it |
| P8 | Segregation of duties: the reviewer or verifier doesn't share the author's model and lineage |
| P9 | Oracle blindness: the builder can't read `legacy/`, and parity returns typed verdicts only |
| P10 | Lock what passed. Protected tests can't be edited. |
| P11 | Abstain rather than guess. Abstentions become a PM mini-gate and are counted as spec defects. |
| P12 | Attempt history on retries. A repeated diff blocks. |
| P13 | Code-health ratchet: nothing may get worse than base |
| P14 | Budget exhaustion is a signal. Raising the budget needs a reason and counts in M1. |
| P15 | Unexercised = unverified at G4 unless waived with a reason |
| P16 | Validation contract first, non-vacuous, approved at G3 |
| P17 | Handoff claims are re-verified, and a mismatch is a defect |
| P18 | Changes to kernel-protected paths require `factory-kernel`: thorough profile, G2/G3/G4 mandatory, benchmark + negative control tests, L0 only. The factory runs from the pinned `vN` (§15, doc 18). |
| P19 | Scores are computed by the engine from human-confirmed inputs. Agents only propose them (doc 19). |
| P20 | Hierarchy integrity: no orphans, and a gap blocks G3 (doc 20). |
| P21 | Mutating actions on staging, prod, or the active factory release need incident commander approval, except pre-approved runbook steps (doc 21). |
| P22 | An open SEV1/SEV2 or an exhausted error budget freezes releases in that area, except linked fixes (doc 21). |
| P23 | `pii`, `security`, `ui`, `perf`, and `data-migration` make their seat, reviewer, pack, and checks mandatory. Profiles can't relax them (like P2). |
| P24 | Readiness fails when a spec lacks the NFR targets and label-required sections its labels and the NFR baseline require. |
| P25 | Every feature change ships behind a registered flag with owner and expiry. Prod enablement steps need P21 approval. |
| P26 | Experiments are pre-registered at G3. The engine computes the readout. Agents never report significance. |
| P27 | Every feature change is released by canary with automated analysis and assessed at G5 within its learn window. |
| P28 | Twins advise, never decide: a digital twin's prediction is only a suggestion in the gate brief. The engine refuses a `twin:` approver or a non-human actor (doc 04 §3.1). |

### Policy packs (doc 12 §4)
`tenancy`, `money`, `owasp-api`, `observability`, `analytics`, `coding-standards`, `privacy`, `security`, `accessibility`, `performance`, `resilience`. Each is a file in `company-os/policies/<pack>.md` plus `<pack>.checks.json`. Each rule declares the stages it applies to (spec, work order, verify, review). A **violation blocks the stage.** The policy coverage view shows the rules checked per stage (DiagMtrc9).

### Non-functional review (doc 12 §9)
Privacy, security, accessibility, performance, and resilience reuse the money and tenancy pattern: a label (`pii`, `security`, `ui`, `perf`, `data-migration`) brings a council seat, a mandatory reviewer, a policy pack, and deterministic checks in verify (P23). In K0 this is designed and deferred: P23 is not wired ([DEFERRED](DEFERRED.md) §1). Seats run when the profile lists them, and an intent can add a seat through `overrides`, as A9 did with privacy. The spec must carry the matching design.md section and NFR targets (P24). Tier B adds a backup-and-restore runbook, a monthly restore drill, and an ops-readiness checklist at R1 (doc 15 §10). A control map links SOC 2 and ISO 27001:2022 controls to factory evidence. That is evidence support, not certification.

### Release control (doc 12 §10)
Feature changes ship behind a registered flag (P25) and release through a canary in both tiers: Argo Rollouts in Tier B, and a flag-based canary on synthetic traffic in Tier A (P27). Optional A/B experiments randomize by location, are pre-registered at G3, and get an engine-computed readout (P26). The post-release assessment (doc 11 §3.1) feeds G5, scoring calibration, retro, and the north star.

### Autonomy ladder (doc 14 §7)
| Level | Human role | Promotion (n ≥ 5 accepted changes in the area) |
|---|---|---|
| L0 | all gates | default |
| L1 | G2 skipped on consensus | M7b = 0, M2f ≥ 60% |
| L2 | G1 auto when triage is confident | + M9 ≤ 10% |
| L3 | G3 sampled at 30% (never for money, tenancy, or P23 labels) | over n ≥ 10 |

G4 is never automatic. **Demotion is automatic** on an escape or revert. Levels live in `company-os/autonomy.md`, and the engine only proposes promotions.

### Gate owners and digital twins (doc 04 §3.1, doc 10 §2.2)
The org chart (`company-os/org/people.json`, 10 people, 9 synthetic) names each gate's owners by gate, target, and label. Routing is advisory in K0. For each owner with consent and past decisions, a `twin` seat (Opus, one call, no tools) predicts their decision from their own gate records and PM notes, and the brief shows "We think <name>'s twin would say: …". Twins never decide (P28). The agreement rate is DiagMtrc28, and delegation is deferred to F19 (doc 14 §7.1). Twins are employee profiling, so they need consent and stay advisory (doc 12 §9.3).

### Traceability (doc 12 §7)
Intent → requirement → scenario → work order → commit/files → test/evidence → gate run → review → decision → deploy. These are generated from the context graph. Any gap blocks G4. Coverage is M10.

---

## 10. Configuration

### Profiles (doc 05)
| Dimension | Fields |
|---|---|
| Cost | `budget.maxUsd`, `maxTokens`, `perCallMaxUsd`, `onThreshold` (pause / degrade), `thresholdPct` |
| Speed | `speed`, `parallelism`, `slaMinutes.<state>` (highlight only, never auto-transition) |
| Discussion | `council.seats[]`, `maxRounds` (0–3), `earlyStopOnConsensus` |
| Planning | `planning.enabled`, `maxSlices`, `prototype` (throwaway, never merged) |
| Models | `complexity` (auto / low / medium / high / critical), `models.tiers` (haiku / sonnet / opus / fable as options; every K0 preset maps all tiers to opus), `seatOverrides`, `fallback` |
| QoS | `qos.tier`, `readinessThreshold`, `loopCaps`, `reviewers`, `gates.G2`, `requireParity`, `requireTenancyTests` |
| Learning loop | `retro.enabled`, `learn.enabled` (default on in standard and thorough), `learn.windowDays` |
| Release | `release.flag` (required / optional), `release.flagMaxAgeDays`, `experiment.enabled` |
| People | `twins.enabled` (on in all presets; suggestions only, P28) |
| Delivery | `delivery.tier` (A / B) |
| Templates and adapters | `templates.<artifact> = id@version`, `templates.design` and `templates.design-demo-app` (design system pins, doc 06 §4.1), `adapters[]` |

**Presets:** `fast` ($3, PM + architect + skeptic, 0 rounds), `standard` ($10, + UX, analytics, and performance/NFR, 1 round, learn on), `thorough` ($30, all 7 standing seats, 2 rounds, planning on). By design, labels add the privacy and security seats in any preset (P23). In K0 this is designed and deferred: P23 is not wired ([DEFERRED](DEFERRED.md) §1). Seats run when the profile lists them, and an intent can add a seat through `overrides`, as A9 did with privacy. The resolved profile is **snapshotted at G1** and clamped by the policy rules.

**Degrade ladder** (doc 05 §3): drop extra rounds, then downgrade unpinned seats one tier, then keep only mandatory reviewers, then blocked. Each step is logged as `budget.degraded`.

**Forecast** (doc 05 §4): Σ planned calls × expected tokens (running average per seat and stage) × price. It is shown as a range at G1 and compared with the actual cost afterwards (DiagMtrc5).

### Templates (doc 06)
Versioned Markdown files with frontmatter (`id`, `version`, `fields`, `requiredSections`). Fields drive the UI forms and the generated JSON schemas. A missing required section fails the stage. Changes pin `id@version`. Template sets group versions. The two design systems (`DESIGN.md` for the control plane, `demo-app/DESIGN.md` for the demo app, plus per-franchisor brand overlays) are versioned the same way (doc 06 §4.1). The registry: intent, triage, plan, council-position, council-log, decision-card, openspec-extensions, work-order, readiness-rubric, handoff, review-finding, acceptance, decision-record, retro, experiment, outcome-review (`templates/`).

---

## 11. Context and semantic layers (doc 17)

| Layer | Answers | Content | Rules |
|---|---|---|---|
| **Foundation** | what is true and governed | the Company OS vault (frontmatter: owner, review-by, source), OpenSpec, work stores, git, code index, compiled to `context/graph.json` | hygiene (doc 10 §3), foundation health DiagMtrc11 |
| **Semantic layer** | how to calculate | `company-os/semantic/{metrics,entities,dimensions,factory-metrics}.yaml`, one calculation per metric | **S1** specs and events reference semantic IDs. **S2** demo rollups are validated against `metrics.yaml`. **S3** factory metrics are computed from `factory-metrics.yaml`. |
| **Context layer** (context broker, MCP) | what applies here, is it current, who owns it, am I allowed | `context_pack`, `lookup_term`, `rules_for`, `lineage`, `freshness`, `may`, `workflow_state` | **C1** packs scoped by seat (least privilege, so no oracle for the builder). **C2** stale critical items force abstention. **C3** provenance cited on every item and claim. **C4** the broker serves the foundation and never invents; gaps become retro proposals. |

**Graph:** node types term, rule, policy, metric, entity, decision, persona, insight, intent, requirement, scenario, work_order, file, test, deploy, incident. Edges `defines`, `governs`, `measures`, `traces_to`, `implements`, `verifies`, `supersedes`, `owned_by`, `cites`, `deployed_as`, `caused`. The graph is rebuilt on each commit and at each stage start. It feeds traceability, the contradiction check, and Obsidian's graph view.

---

## 12. Storage and file layout

| Store | Path | Answers | Mutability |
|---|---|---|---|
| State | `work/<id>/state.json` | current state, profile snapshot, labels, loops, budget ledger, artifact links | engine-written |
| **Audit** | `work/<id>/audit.jsonl` | who decided what, when, under which policy | append-only, hash-chained |
| **Telemetry** | `work/<id>/telemetry.jsonl` | factory performance (events in doc 13 §4) | append-only, backfill allowed (`outcome`, `final`) |
| **Traces** | `work/<id>/traces/<call>.json` | what the agent saw and did | write-once |
| Gates | `work/<id>/gates/G<n>.json` | decision, approver, notes, choices | write-once per decision |
| Twins | `work/<id>/twins/<gate>-<n>.json` | what a gate owner's twin predicted, with confidence and cited decisions | write-once |

The audit/telemetry/trace split supersedes the single `events.jsonl` in doc 03 §7 (doc 14 §8).

```
company-os/   constitution.md INDEX.md strategy/ customers/ market/ domain/ analytics/ process/ team/
              decisions/ policies/ semantic/ org/ autonomy.md
templates/  profiles/  seats/        process configuration (versioned)
openspec/     specs/ changes/<id>/{proposal,design,tasks}.md specs/ work-orders/
work/<id>/    state.json audit.jsonl telemetry.jsonl traces/ gates/ twins/ council/ build/
context/      graph.json             compiled foundation
engine/  control-plane/  context-broker/       (kernel-protected: engine state machine, policies, gate runner)
factory/      releases/vN/            pinned running version (build with N, ship N+1)
demo-app/     src/ test/{unit,acceptance,tenancy,parity}/ legacy/ (oracle, protected) migrations/
qa/  bench/  backlog/  inbox/
delivery/     (Tier B) compose, k3d, argo apps, env/{staging,prod}, alerts
```

---

## 13. Observability and metrics (canonical: doc 13)

**North star:** accepted changes per week that, after 30 days, have no revert, hotfix, or escaped defect (provisional before that).

| ID | Metric | Counter-metric |
|---|---|---|
| M1 | Unplanned human touches per accepted change | M7b |
| M2 / M2f | Acceptance rate (pending shown separately) / first-pass acceptance | M9 / M7b |
| M3 | Discard ratio (lines in non-final attempts) | M2 |
| M4 | Lead time draft→G4, p50/p90 (Tier B: split engine vs delivery) | M9 |
| M5 | Human wait share | M4 |
| M6 | Change failure rate | M2 |
| M7a / M7b | Gate catch distribution / escape rate | n/a / M1 |
| M8 | Spec defect rate (abstentions, G3 revisions, spec-rooted defects): the "ambiguity tax" | M4 |
| M9 | 30-day rework rate | M4 |
| M10 | Traceability coverage | n/a |
| M11 / M11w | Cost per accepted change (+ human minutes) / waste ratio | M7b / M2 |
| M12 | Human minutes per accepted change, by activity | M7b |
| O1–O5 | Deploy frequency, DORA lead time, MTTR, customer defects, outcome hit rate (measured in Tier B) | n/a |

**Rules:** every metric is computed from events, shows its raw count next to the rate, uses percentiles, is segmented like-with-like, has a baseline first, versioned definitions, no composite score, and acceptance is not treated as impact (doc 13 §5a). **Playbook:** "if X, look at Y" (doc 13 §5b). **Trace scorers:** task-compliance, efficiency, verbosity, quality, redundant-tests, seat-discipline, domain-rules. They are sampled and read as trends, never gates. Each judge is calibrated against PM labels and must reach ≥ 80% agreement (doc 13 §6). **Twin agreement** (DiagMtrc28) is the share of gate decisions where a twin's prediction matched the human.

---

## 14. Delivery tiers and integrations

| Tier | Release means | Stack | Metrics enabled |
|---|---|---|---|
| **A, Lite** (default) | G4 accept → merge to local `main` | Node only | M1–M12 |
| **B, Full path** (stretch) | healthy prod sync | Forgejo + Actions runner + registry → k3d (staging, prod) via Argo CD with an Argo Rollouts canary by default → Postgres per namespace → OTel → Prometheus + Alertmanager → engine webhooks | + O1–O4, real M6 |

Tier B path: PR by the factory bot, then CI (`npm run check` plus image build), then branch protection (CI green + PM approval), then merge, staging sync, smoke and QA, **R1** (with ops readiness), a canary prod sync, then an SLO alert opens an incident, which records `defect.escaped`, triggers a rollback, and creates a hotfix intent. MTTR is measured from alert to resolution. Cloud services aren't emulated. If they're needed, use Azurite (Azure), not LocalStack (AWS), to match ServiceMinder's stack (doc 15 §6).

**Adapters** (doc 03 §6, doc 07 §1): the `WorkAdapter` interface has `onTransition`, `onGateOpened`, and `pollGateDecisions`. `local-kanban` is active. Linear, Jira (+ Confluence), Slack, and GitHub are stubs shown in the Integrations panel. Forgejo is the local stand-in for GitHub.

---

## 15. Self-hosting: two targets (doc 18)

The factory's **first target is itself**. It is built and improved through its own workflow, in parallel with the demo app.

| Aspect | Design |
|---|---|
| **Bootstrap (K0)** | A minimal **hand-built kernel K0**, built directly with Claude Code *outside* the factory. It contains the engine state machine, file store, agent runner, deterministic gate, and CLI gates. **Everything after K0 goes through the factory.** |
| **Two targets** | Every change declares `target: factory \| demo-app` in its intent. There is one combined backlog, interleaved by dependency: factory capabilities such as the council, the control-plane UI, or the context broker are scheduled before the demo-app items that need them. |
| **Build with N, ship N+1** | The running factory always executes from a **pinned released version** (`factory/releases/vN`), never from the worktree it is modifying. A new version `vN+1` activates only after **G4 + the factory benchmark** (doc 14 §9) pass. Rolling back to `vN` is one command. |
| **Kernel-protected paths** | `engine/` state machine, policy rules, the gate runner, and `company-os/policies/`. Changes to them require the label **`factory-kernel`**, which means: `thorough` profile, mandatory G2, G3, and G4, benchmark plus negative control tests (doc 14 §9), and **never autonomy above L0**. |
| **Metrics** | Every metric is segmented by `target`. Factory changes count toward the north star like any other accepted change, and the benchmark catch count is their extra guardrail. |
| **Status and cost** | Implementation progress and the cost ledger: [IMPLEMENTATION-STATUS](IMPLEMENTATION-STATUS.md). Unresolved decisions: [OPEN-QUESTIONS](OPEN-QUESTIONS.md). |

Why it matters: the factory proves its own process on the code with the highest stakes, its own guardrails. "Build with N, ship N+1" keeps a bad factory change from grading itself.

---

## 16. Failure modes and how the design handles them

| Failure mode | Mechanism | Detected by |
|---|---|---|
| Building the wrong thing fast | Evidence required in the intent, G1 framing before spend, learn and G5 | O5 outcome hit rate, M9 |
| Agents guess domain rules | Company OS rules, context packs, clarify, abstain (P11), `domain-rules` scorer | M8, M7a |
| Plausible but wrong output (e.g., rounding per line instead of per period) | Parity oracle with typed verdicts (P9), skeptic seat, money reviewer | M7a (parity), M7b |
| Tests written to pass | Validation contract by a separate validator, non-vacuous check, protected tests (P10, P16) | `vacuous` verdicts, `redundant-tests` scorer |
| Gaming via bloat, duplication, or broad catches | Health ratchet (P13), size guard, net-LOC discipline | DiagMtrc3, DiagMtrc4, `efficiency` scorer |
| Brute-force retry loops | Loop caps (P3), attempt history (P12), budget as a signal (P14) | M3, M11w, DiagMtrc1 |
| False claims of success | Handoff re-verification (P17), re-run of all checks after a fix | `handoff.mismatch`, M7a |
| Self-review blind spots | Segregation of duties (P8) | M7b by role (DiagMtrc2) |
| Unexercised paths | QA validator, P15 | UNVERIFIED count at G4 |
| Tenant data leak | RLS, leak suite, tenancy pack, mandatory reviewer (P2) | `policy.violation`, M7b |
| Context rot and oversized context | One process per call, scoped packs (C1), small work orders | NFR-3, `verbosity` scorer |
| Stale or contradictory knowledge | Freshness and stale flags (C2), contradiction check, owners and review-by | DiagMtrc11 foundation health |
| Spec bureaucracy and markdown overload | Profiles, size budget, G3 shows deltas plus executable checks only | M12, M4 |
| Cost overrun | Forecast, per-call caps, degrade ladder, hard ceiling (P4) | M11, DiagMtrc5 |
| Gates too permissive as autonomy grows | Evidence-based promotion, automatic demotion, 20% audit (P7) | M7b per area |
| Process "improvements" that make things worse | Factory benchmark before adopting tuning, profile A/B, distributions over runs | benchmark catch count, M1/M8/M12 vs M7b |
| Secrets leaking into code or prompts | Secret scan (P6), no secrets in prompts (NFR-7), local `.env.local` | `blocked` events |
| Escaped defect in production (Tier B) | SLO alerts, incident → rollback → hotfix intent, retro adds a gate | O3 MTTR, M6, M7b |
| The factory weakens its own guardrails | Kernel-protected paths + `factory-kernel` label, build with N / ship N+1, benchmark + negative control tests, L0 only (§15) | benchmark catch count, control-test failures |

---

## 17. Out of scope and open questions

The live list of open questions is in [OPEN-QUESTIONS](OPEN-QUESTIONS.md). The items below are the design-time snapshot.

**Out of scope for the POC** (doc 02): real Jira, Linear, Slack, or GitHub integrations (stubs only), multi-user authentication, cloud deployment, local models, Loom/DataHub-scale context platforms (the broker interface allows swapping one in later), GraphQL for the demo app (REST is chosen and the mismatch is noted, doc 03 DesDcsn6), and spec-as-source regeneration.

**Open questions:**
1. Does PGlite support the RLS role switching we need? A Phase 0 spike decides, with Docker Postgres as the fallback (doc 09 Risks).
2. Will the Poland hiring process keep the AI-artifact requirement (link plus two sentences)? This determines the shape of the submission (doc 09).
3. Gate UI identity: is a free-text approver name enough for the demo, or is lightweight local authentication needed?
4. Calibration sample size for trace scorers at POC volume (about 3 changes) is too small for stable agreement numbers, so results should be reported with their n.
5. The learn and G5 loop runs on synthetic traffic in Tier A (Q-D3). Is Tier B worth its ~3 days for real outcome and DORA data?
6. Seat count vs cost: should `standard` include the money seat by default, given how much of the backlog touches money?

---

## 18. Doc map

| Doc | Owns |
|---|---|
| [README](../README.md) | Overview and index |
| [GLOSSARY](GLOSSARY.md) | Domain, factory, and metric terms |
| [01 Context and research](01-context-research.md) | ServiceMinder challenges, sources, orchestration patterns |
| [02 Product spec](02-product-spec.md) | Problem, users, scope, FR and NFR, POC success |
| [03 Architecture and design](03-architecture-design.md) | Components, decisions DesDcsn1–DesDcsn8, runner, seats, council, adapters |
| [04 Workflow state machine](04-workflow-state-machine.md) | States, transitions, gates, policy rules P1–P28 |
| [05 Work profiles](05-work-profiles.md) | Configuration dimensions, presets, degrade ladder, forecast |
| [06 Templates](06-templates.md) | Template registry, format, versioning, sets |
| [07 Control plane UI](07-control-plane-ui.md) | Screens, gate pages, API, integrations panel |
| [08 Demo app and backlog](08-demo-app-and-backlog.md) | Franchise-ops app, domain model, backlog 1–7 |
| [09 Implementation plan](09-implementation-plan.md) | Phases 0–6, cost estimate, risks, submission |
| [10 Company OS](10-company-os.md) | Vault form, elements, job maps, org chart and digital twins, hygiene, seed |
| [11 PM operating model](11-pm-operating-model.md) | Role shift, friction countermeasures, retro, learn, G5, evidence |
| [12 Governance and traceability](12-governance-traceability.md) | Stages, living specs, work orders, policy packs, recover, traceability, non-functional review, release control |
| [13 Metrics catalog](13-metrics.md) | Hierarchy, north star, core and diagnostic metrics, events, reporting, scorers |
| [14 Validation, handoffs, autonomy](14-validation-handoffs-autonomy.md) | Validation contract, QA, handoffs, parallelism, autonomy ladder, stores, self-tests |
| [15 Local delivery stack](15-local-delivery-stack.md) | Tier B components, path, DORA, demo scenario |
| [16 SDD concept coverage](16-sdd-concept-coverage.md) | SDD level, clarify, constitution, right-sizing, critiques |
| [17 Semantic and context layer](17-semantic-and-context-layer.md) | Foundation, semantic layer, context broker, graph |
| [18 Self-hosting factory](18-self-hosting-factory.md) | K0 bootstrap, two targets, build with N / ship N+1, kernel-protected paths |
| [19 Scoring and prioritization](19-scoring-prioritization.md) | Pluggable sizing and prioritization models, ranking policy, calibration (P19) |
| [20 Work hierarchy](20-work-hierarchy.md) | Themes → epics → features → stories → tasks, bugs, spikes, rollups (P20) |
| [21 Incident management](21-incident-management.md) | Incident lifecycle, investigator seat, runbooks, freeze, postmortem (P21, P22) |
| [22 Operating cadence and integration](22-operating-cadence-and-integration.md) | Inbound triggers, night shift and morning gate queue, live context, DPMO |
| [IMPLEMENTATION-STATUS](IMPLEMENTATION-STATUS.md) | Build progress and cost ledger |
| [OPEN-QUESTIONS](OPEN-QUESTIONS.md) | Unresolved decisions |
| [DEFERRED](DEFERRED.md) | Intentionally deferred items, with triggers to revisit |
| [templates/](../templates/) | Default artifact templates |
| [AGENTS.md](../AGENTS.md) | Instructions for AI agents working in this repo |
| [DESIGN.md](../DESIGN.md) | Visual design system for the control plane |
| [demo-app/DESIGN.md](../demo-app/DESIGN.md) | Design system for the demo app's product UI, with brand overlays |
