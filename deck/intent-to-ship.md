---
marp: true
theme: default
paginate: true
size: 16:9
title: Intent-to-Ship. A PM workflow for an AI-native team
style: |
  section { font-family: "Inter", "Helvetica Neue", Arial, sans-serif; font-size: 24px; color: #1a1a1a; background: #ffffff; padding: 48px 64px; }
  h1 { font-size: 44px; color: #0b3d5c; margin-bottom: 0.3em; }
  h2 { font-size: 34px; color: #0b3d5c; }
  table { font-size: 19px; border-collapse: collapse; }
  th { background: #e8eef3; color: #0b3d5c; }
  th, td { padding: 4px 10px; border: 1px solid #c9d3db; }
  code, pre { font-size: 17px; background: #f4f6f8; color: #1a1a1a; }
  pre { padding: 12px; border-radius: 6px; line-height: 1.3; }
  blockquote { border-left: 5px solid #0b7a75; color: #333; font-style: normal; }
  .small { font-size: 18px; color: #555; }
  section.lead h1 { font-size: 56px; }
---

<!-- _class: lead -->

# Intent-to-Ship

### How one PM directs AI agents from problem to shipped, verified software, with humans deciding at the gates

A design and POC proposal for ServiceMinder

<span class="small">Status: design complete, **nothing built yet**. Everything runs locally: Node, files, git, `claude -p`.</span>

<!--
Open by saying plainly that this is a proposal plus a POC design, not a finished product. The posting asks for "something you built, prototyped, or automated with AI". This deck is the design. The repo and a recorded run come next.
-->

---

## The problem: when agents write the code, product thinking becomes the bottleneck

- Agents now produce code and tests faster than a team can *decide what to build*
- Vague intents make agents **guess domain rules**. The output looks plausible and is wrong.
- Passing tests ≠ solving the customer's problem
- High PR volume can hide weak discovery, messy UX, and rework
- Most PM work today lives in heads, chat threads, and one-off prompts. It isn't repeatable, auditable, or cost-controlled.

> The PM's job shifts from writing tickets to **framing problems, forcing non-functional questions early, and owning the correctness of what agents build.**

<!--
This is the core thesis. The rest of the deck is a system that makes that shift concrete.
-->

---

## ServiceMinder's context, in their own words

| They say | Implication |
|---|---|
| "Rebuilding the platform from scratch": a TS modular monolith on Postgres | Every change lands in a rewrite |
| The hard part is **matching existing behavior**. Money logic is tested against the current system. | Parity must be a gate, not a hope |
| Tenancy is non-negotiable: **RLS on every query** | Leak tests are mandatory |
| Agents write most code and tests. Gates block bad releases. | Process must live in code |
| Franchise pains: royalties from recorded work, territories as contracts, network rollups, brand consistency | The backlog comes straight from these |

<span class="small">Sources: the PM and Senior SWE job posts, and the blog posts "10 Questions…", "8 things… AI", and "6 Pitfalls…"</span>

<!--
Show that I've read their material. Behavior parity and tenancy are the two engineering risks they call out. Both become first-class gates.
-->

---

## Principle: agents create, code owns the process

- **Agents** do the creative work: framing, discussing, specifying, building, reviewing
- **A deterministic engine** owns state, gates, budgets, loop caps, and policy
- An agent can never declare a stage done (P1)
- **Humans decide** at explicit, recorded gates
- **Verifiers are code** wherever possible: tests, parity, tenancy, policy
- Every decision, cost, and handoff is in an append-only audit trail

> "AI builds, the human approves." "Autonomous reasoning, supervised action."

<!--
This framing borrows from software-factory projects and NTT's writing. The point: instructions are advice and gates are enforcement.
-->

---

## System overview

```mermaid
flowchart TB
    CP["Control plane (localhost web app)<br/>board · gates · profiles · templates · metrics"]
    EN["Workflow engine (Node)<br/>state machine · policies · budget · audit/telemetry/traces · adapters"]
    PM["PM factory<br/>intake · council · clarify · spec"]
    BF["Build factory<br/>builder · validators · reviewers (worktree)"]
    GR["Gate runner<br/>tests · parity · tenancy · lint · ratchet · scan"]
    RN["one fresh claude -p per agent call<br/>(model, budget, tools per seat)"]
    CTX["Company OS · semantic layer · context broker (MCP) · OpenSpec · demo app"]
    CP -- "REST + SSE" --> EN
    EN -- decisions --> CP
    EN --> PM
    EN --> BF
    EN --> GR
    PM -- "OpenSpec change" --> BF
    BF --> GR
    PM --> RN
    BF --> RN
    RN --> CTX
```

<!--
Rendering: diagrams are Mermaid code fences. They render on GitHub and in the editable `deck/intent-to-ship.pptx`, where they are pre-rendered images. Marp doesn't render Mermaid itself, so for Marp output pre-render them with mermaid-cli (`npx @mermaid-js/mermaid-cli`).

Key design choice: the orchestrator is Node code, not an LLM. Claude Code subagents can't spawn subagents, so each agent call is a fresh headless process with its own model, budget cap, tool allowlist, and JSON schema.
-->

---

## Lifecycle: every change, every state, every gate

```mermaid
flowchart LR
    I["draft → intake"] --> G1{{"G1 framing"}} --> C["planning? → council"] --> G2{{"G2 trade-offs"}}
    G2 --> S["clarify + spec ⇄ readiness"] --> G3{{"G3 spec freeze<br/>+ validation contract"}}
    G3 --> B["build ⇄ verify ⇄ review"] --> G4{{"G4 acceptance"}}
    G4 --> R["retro → released → learn"] --> G5{{"G5 keep / iterate / cancel"}} --> D["done"]
    B -. "budget / loop cap / error" .-> BL["blocked"]
```

| Gate | The human decides |
|---|---|
| G1 | Is this the right problem? Profile and cost forecast |
| G2 | Open trade-offs the council couldn't settle |
| G3 | Spec, design, work orders, and executable acceptance checks |
| G4 | Each scenario against its evidence. Accept, or reject to build or spec. |
| G5 | Did it move the success metric? |

<!--
Optional stages (planning, learn) are configured per intent. G3 and G4 can never be auto-approved.
-->

---

## The council: multi-agent intent discussion

**Round 1, fan-out.** Seats write independent positions, so no one anchors on whoever speaks first.
PM · UX · Architect · Performance/NFR · **Money-correctness** · **Analytics** · **Skeptic**

**Synthesis.** The PM seat merges positions into a log of *agreed* and *open* items.

**Rounds 2–N, moderated.** Only seats with open objections speak. The council stops early on consensus.

**Escalation to G2.** Each remaining open item becomes a **decision card**:

| Option | Held by | Argument | Cost implication |
|---|---|---|---|
| Round per line | Architect | Simpler code | Mismatches legacy |
| Round per period | Money seat | Matches oracle | One aggregation step |

<!--
Patterns used: fan-out/fan-in for round 1, group chat with a manager for rounds 2+, a human for what remains. Non-functional concerns (performance, tenancy, money, analytics) get their own voices from the start.
-->

---

## Clarify, then spec, sized to the problem

- **Clarify step:** find ambiguities (empty states, errors, permissions, boundaries, concurrency, rounding, periods, undefined terms)
  - answered from the Company OS with a citation, **or** asked of the PM
  - recorded in `proposal.md → Clarifications`
- **OpenSpec change:** `proposal.md` · delta `specs/` (WHEN/THEN + Evidence) · `design.md` · work orders
- **Readiness verifier** (a different model): rubric score plus blocking checks
- **Right-sized**, so a bug fix never becomes 16 acceptance criteria:

| Complexity | Max requirements | Max scenarios |
|---|---|---|
| low | 2 | 5 |
| medium | 5 | 15 |
| high | 10 | 40 |

<!--
This answers Birgitta Böckeler's critique of SDD tools: one workflow for every size, plus verbose markdown review. We are spec-anchored, not spec-as-source.
-->

---

## Validation contract first

> "Defines correctness independently of implementation."

- A **validator seat**, separate from the builder and using a different model, compiles each scenario into executable acceptance checks **before** any build
- Each check is tagged with its scenario ID and **must fail** on the current code. A check that already passes is flagged `vacuous`.
- G3 approves the spec **and** the checks together. The PM reviews runnable scenarios, not prose.
- After G3 the checks are **protected**: the builder implements against them and cannot change them
- A builder that thinks a check is wrong must **abstain** and ask. It can't edit the check.

<!--
This is the single most important guard against "plausible but wrong". It comes from Factory.ai's Missions write-up and from test-first practice.
-->

---

## Build loop: the deterministic gate is the verifier

```mermaid
flowchart LR
    WO["work order<br/>traces_to · allowed_paths · size S or M"] --> BU["builder (git worktree)<br/>→ handoff record"]
    BU --> RR["engine RE-RUNS everything<br/>(handoff = evidence, not proof)"]
    RR --> CK{"tests · acceptance · parity · tenant-leak<br/>policy packs · health ratchet · secret scan"}
    CK -- "fail: typed verdict + attempt history (≤ cap)" --> BU
    CK -- "cap exceeded" --> BL["blocked"]
    CK -- pass --> RV["risk-routed reviewers (fan-out)<br/>+ QA validator on user paths"]
```

- **Oracle blindness:** the builder can't read the legacy fixtures. Failures say `mismatch-rounding`, never the expected value.
- **Health ratchet:** lint, duplication, and complexity can't get worse
- **Lock what passed:** re-run every time, and a regression fails immediately
- **Unexercised = unverified:** a scenario with no executed evidence blocks G4

<!--
The oracle-blindness idea comes from NTT's self-correcting agent: the verifier never reveals the stored value, so corrections have to come from the source.
-->

---

## Where AI output fails, and how it's designed around

| Failure mode | Countermeasure |
|---|---|
| Guesses domain rules | Company OS rules, the clarify step, abstain-don't-guess |
| Plausible but wrong (e.g. rounding) | Parity oracle, validation contract, skeptic seat |
| Games the check (weakens tests, copies answers) | Protected tests, oracle blindness, health ratchet |
| Claims it ran things it didn't | Engine re-verifies every handoff |
| Brute-force thrashing | Loop caps, attempt history, **budget exhaustion = fix the spec** |
| Grades its own homework | Author ≠ reviewer model (segregation of duties) |
| Bloat and reinvented primitives | Net-LOC discipline, duplication check, efficiency scorer |
| Context rot in long sessions | A fresh process per call, scoped context packs |

<!--
This slide answers the posting line "you have a clear view of where AI output fails and how you design around it". Every row maps to a rule in doc 04 or doc 14.
-->

---

## Human gates and graduated autonomy

Autonomy is earned **per area** (e.g. docs, ui-copy, money), based on evidence:

| Level | Human does | Promoted when (last ≥5 accepted) |
|---|---|---|
| L0 | All gates | Default |
| L1 | G2 skipped on consensus | Zero escapes, first-pass ≥ 60% |
| L2 | G1 auto when triage is confident | And 30-day rework ≤ 10% |
| L3 | G3 sampled at 30% | Over ≥10 changes. **Never for money or tenancy.** |

- G4 acceptance is **never** automatic
- An escaped defect or a revert **automatically demotes** the area
- Every gate decision is recorded with approver, time, and rationale

<!--
Follows GitLab's advice: expand autonomy only when there's evidence the controls work.
-->

---

## Every piece of work is configurable

| Dimension | Knobs |
|---|---|
| Cost | `maxUsd`, `maxTokens`, `perCallMaxUsd`, threshold → pause or **degrade** |
| Speed | `fast` / `balanced` / `thorough`, parallelism, SLA per state |
| Discussion depth | seats, `maxRounds`, early stop on consensus |
| Planning | on or off, max slices, throwaway prototype |
| Complexity → models | low→haiku · medium→sonnet · high→opus · critical→fable, plus pins per seat |
| QoS | readiness threshold, loop caps, reviewer breadth, G2 policy |

**Degrade ladder:** drop extra rounds → downgrade non-pinned seats → mandatory reviewers only → blocked.
**Cost forecast** shown at G1 as an expected and maximum range, and compared with the actual after done.

<!--
Presets are fast, standard, and thorough, with field-level overrides per intent. The policy rules always win over profile settings.
-->

---

## Templates are configuration

- Every artifact is rendered from a **versioned Markdown template**: intent, triage, plan, council position, decision card, spec extensions, work order, handoff, review, acceptance, retro, decision record
- Frontmatter `fields` → the UI form and validation. `requiredSections` → checked on agent output.
- Edits in the app create `@n+1`, and running changes keep their pinned version
- **Template sets** (e.g. "ServiceMinder default", "Lightweight bugfix") are selected per profile
- Changing the process ("specs must include a rollback plan") means **editing a template, not code**

```yaml
id: intent
version: 1
fields: [title, problem, who, evidence, successMetric, outOfScope, labels, profile]
requiredSections: [Problem, Who is affected, Evidence, Out of scope]
```

<!--
This is the posting's "build and maintain the templates that both the team and our agents depend on", made operational.
-->

---

## Company OS, semantic layer, context layer

- **Company OS:** an Obsidian vault in git. Constitution, strategy, personas, glossary, **domain rules** (royalty, tenancy, territory), decisions, event taxonomy, DoR/DoD, AI failure modes.
- **Semantic layer:** one definition per metric and entity (`m.royalty_base`, `m.lead_conversion`, …), so revenue means the same thing in specs, rollups, events, and dashboards
- **Context layer:** a local **context broker (MCP)** serving each seat a scoped **context pack**, where every item carries:
  - provenance (file@commit) · owner · **freshness** (stale flag)
  - applicable policies · lineage · workflow state
- Stale critical context → the agent abstains. Gaps found → retro proposals to the foundation.

> "Both consume context. Neither produces it." Start with the foundation.

<!--
This connects to ServiceMinder's own line, "AI is only as good as the data underneath it", and to their point about network benchmarking needing consistent definitions.
-->

---

## Governance and traceability

- **Define → design → build → govern → deliver.** Governance runs *during* generation, not after.
- **Policy packs:** tenancy · money · owasp-api · observability · analytics · coding standards. A violation **blocks** the stage.
- **Architecture approved before implementation.** Design changes after G3 go back through spec.
- **Legacy intent recovery:** recover what the old system *actually* does before discussing a change, which directly targets their rewrite
- **Traceability matrix** (any gap blocks G4):

`intent → requirement → scenario → work order → commit → test/evidence → gate → review → decision → deploy`

<!--
Adapted from Opsera's software factory model and OpenSpec's living specifications.
-->

---

## Metrics: thin, exact, paired

**North star:** accepted changes per week that survive 30 days with no revert, hotfix, or escaped defect.

| Metric | Counter-metric |
|---|---|
| M1 unplanned human touches per accepted change | M7b escape rate |
| M2 acceptance rate (pending shown separately) | M9 30-day rework |
| M4 lead time p50/p90 (agent vs human wait) | M9 rework |
| M8 spec defect rate (the "ambiguity tax") | M4 lead time |
| M11 cost per accepted change, M11w waste ratio | M7b escape rate, M2 acceptance |

- Every metric is computed from events, never self-reported. Raw counts are shown next to rates, with percentiles, segmented by profile.
- **LLM-as-judge trace scorers** are read as trends, never as gates, and calibrated against human labels
- We deliberately don't track lines of code, PR counts, or tool usage

<!--
Sources: prompt2bot on subordinate metrics, Warp on trace scorers, GitLab on reporting rules. Each metric has a formula and an event source in doc 13.
-->

---

## The full delivery path, emulated locally (Tier B)

```mermaid
flowchart LR
    A["G4 accept"] --> B["Forgejo PR"] --> C["Actions CI<br/>(same checks)"] --> D["merge → image"]
    D --> E["k3d staging<br/>(Argo CD)"] --> F["smoke + QA"] --> G{{"R1 release"}} --> H["prod"]
    H --> I["Prometheus SLO<br/>→ Alertmanager"] --> J["incident"] --> K["rollback"] --> L["restored"]
```

- Real **DORA**: deploy frequency, lead time, change failure rate, **MTTR**
- **Demo scenario (clearly labelled as a *seeded* defect):** a slow rollup passes the pre-merge gates, then a latency alert fires in "prod." The engine opens an incident, rolls back, and creates a hotfix intent. The retro proposes a production-size performance check, which must pass the factory benchmark first.
- Tier A (default) needs only Node, and "release" means merge. Tier B is optional and needs Docker via Colima.

<!--
No LocalStack: ServiceMinder runs on Azure and the demo app needs no cloud services. Azurite would be used if storage were ever needed.
-->

---

## The factory builds itself

- **K0 kernel**, built by hand and kept small: engine state machine, policy rules, gate runner, agent runner. It is just enough to run one change end to end.
- After that, **every factory improvement is a change through the factory** (`target: factory`), interleaved with demo-app changes on the same board
- **Build with N, ship N+1:** the factory runs from a pinned release. A new version activates only after G4 and a passing **factory benchmark**, and rollback is one command.
- **Kernel paths** (engine, policies, gate) carry the label `factory-kernel`:
  - `thorough` profile, all gates mandatory
  - autonomy **L0 forever**
- Retro tuning proposals use the same route, so the process improves under its own controls

<span class="small">Details: docs/18-self-hosting-factory.md</span>

<!--
This is dogfooding with a safety net. The factory never modifies the version that's currently running it, and changes to the kernel get the strictest treatment in the system.
-->

---

## Demo app and backlog: grown only through the factory

Mini franchise ops: REST + PGlite (real Postgres RLS) + a static web UI

| # | Intent | Labels | Profile |
|---|---|---|---|
| 1 | Tenant hierarchy and isolation | tenancy | thorough |
| 2 | Jobs and invoices per location | money, tenancy | standard |
| 3 | **Royalty calculation with legacy parity** ★ | money | thorough |
| 4 | Period close and invoice locking | money, tenancy | standard |
| 5 | Territories and lead routing | tenancy | standard |
| 6 | Network rollups, benchmarking, outliers | n/a | standard |
| 7 | Brand templates pushed to locations | tenancy | fast |

**Must-ship: items 1–3.** ★ is the showcase. Agents typically round per line instead of per period, and the oracle catches it.

<!--
REST instead of their GraphQL is a deliberate simplification for the POC, and the write-up will note it. PGlite gives real RLS without Docker.
-->

---

## Plan and cost

| Phase | Scope | Days |
|---|---|---|
| Phase 0 | Repo, OpenSpec, Company OS seed, templates, demo seed + oracle | 1 |
| Phase 1 | Engine: state machine, policies, runner, budget, context broker | 2 |
| Phase 2 | Control plane: board, gates, editors, integrations stubs | 1–2 |
| Phase 3 | PM factory: seats, council, clarify, spec, readiness | 1–2 |
| Phase 4 | Build factory: validation contract, worktree, gate, reviewers | 1–2 |
| Phase 5 | Run items 1→3, capture a "caught it" story, package | 1–2 |
| Phase 6 (stretch) | Local delivery stack and seeded-incident demo | ~3 |

**Estimated model spend for items 1–3: about $25–50.** The real numbers come from the ledger and will be reported, including the failures.

Only Phase 0 and the kernel K0 are built by hand. Everything after that ships *through* the factory (doc 18). Status and the cost ledger are in `docs/IMPLEMENTATION-STATUS.md`.

<!--
Be honest: the estimates are rough. The point is that cost is forecast, capped, and reported per change.
-->

---

## What I'd measure in my first 90 days at ServiceMinder

- **Days 1–30, baseline.** Map where specs and decisions live today. Measure spec defect rate and rework on recent changes. List the undocumented legacy money rules.
- **Days 31–60, foundation.** Seed the Company OS with glossary, royalty and tenancy rules, and the event taxonomy. One semantic definition each for revenue, royalty base, and conversion.
- **Days 61–90, one area end to end.** Run a single product area through intent → council → spec → validation contract → ship, at autonomy L0.
- **Track:** M8 spec defects ↓, M1 unplanned touches ↓, M7b escapes stable at ~0, M9 rework ↓, human wait share visible
- **Earn autonomy** per area only when the numbers support it

<!--
This turns the POC into an operating plan. It's adoption by evidence, not a big-bang process change.
-->

---

<!-- _class: lead -->

# What it taught me

**TO FILL AFTER THE RUN:** two sentences on what actually happened.

<span class="small">Draft direction: agents were fastest where the spec was exact and most dangerous where it was merely plausible, so the leverage moved to the gates and the domain rules, not the prompts.</span>

**Repo:** `<link TO FILL>` · **Walkthrough:** `<recording TO FILL>`

Design and POC proposal. Nothing is built yet. Any demo defect is seeded and labelled.

<!--
The posting asks for a link plus two sentences on what it taught you. Write these honestly after the real run, not before.
-->
