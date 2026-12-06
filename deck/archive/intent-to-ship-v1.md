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

<span class="small">Status: **K0 kernel built; first live run in progress.** Everything runs locally: Node, files, git, `claude -p`.</span>

<!--
Open by saying plainly that this is a proposal plus a working kernel, not a finished product. The posting asks for "something you built, prototyped, or automated with AI". The kernel exists and has tests; the first real change (A1) is waiting at G1. Everything past K0 is design until the factory builds it.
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

## What's built, and the evidence

| Part | What exists today | Evidence |
|---|---|---|
| **Engine (K0)** | State machine with policy guards, hash-chained audit, budget ledger, `claude -p` runner, orchestrator, CLI gates | `engine/`, `factory verify-audit` |
| **Gate runner** | Secret, protected-path, oracle-reference, and scope scans, plus handoff re-verification | `engine/gate-runner/` |
| **Oracle blindness** | The builder is denied reading the parity oracle | Deny rule verified with a live call |
| **Benchmark** | Catches **5/5** planted defects. Negative controls. **154** factory tests pass. | `node bench/run.ts`, `check:factory` |
| **Demo-app seed** | PGlite with RLS, plus a 12-fixture legacy parity oracle. Per-line rounding fails R02, R04, R05, R12. | `demo-app/legacy/` |
| **Company OS** | Drafted from 15 public pages of getserviceminder.com. Every file is labelled sourced, inferred, or hypothesis. | `company-os/` (unreviewed) |
| **Spikes** | Q-B1 `claude -p` + `--json-schema` is enough · Q-B2 cost is reported per call · Q-C1 OpenSpec runs non-interactively · Q-D1 PGlite RLS works with `SET LOCAL ROLE` (the superuser bypasses it) | OPEN-QUESTIONS |
| **Live A1 run** | Opus triage, **$0.05**, labels `tenancy` + `security`. Waiting at G1. | `work/A1-tenancy/` |

<!--
Everything on this slide can be re-run from the repo. Nothing past K0 is built: the control plane UI, the full council, the context broker, and release control are still design. Q-B2: costs are list-price notional costs under a subscription login.
-->

---

## Principle: agents create, code owns the process

- **Agents** do the creative work: framing, discussing, specifying, building, reviewing
- **A deterministic engine** owns state, gates, budgets, loop caps, and policy
- An agent can never declare a stage done (P1)
- **Humans decide** at explicit, recorded gates
- **Verifiers are code** wherever possible: tests, parity, tenancy, policy
- Every decision, cost, and handoff is in an append-only, hash-chained audit trail

> "AI builds, the human approves." "Autonomous reasoning, supervised action."

<!--
This framing borrows from software-factory projects and NTT's writing. The point: instructions are advice and gates are enforcement.
-->

---

## Lifecycle: every change, every state, every gate

```mermaid
flowchart LR
    I["draft → intake"] --> G1{{"G1 Framing"}} --> C["planning? → council"] --> G2{{"G2 Trade-offs"}}
    G2 --> S["clarify + spec ⇄ readiness"] --> G3{{"G3 Spec freeze<br/>+ validation contract"}}
    G3 --> B["build ⇄ verify ⇄ review"] --> G4{{"G4 Acceptance"}} --> RT["retro"]
    RT --> CN["canary behind a flag → released"] --> L["learn: post-release assessment"]
    L --> G5{{"G5 Outcome<br/>(always for features)"}} --> D["done"]
    B -. "budget / loop cap / error" .-> BL["blocked"]
```

| Gate | The human decides |
|---|---|
| **G1** Framing | Is this the right problem? Profile and cost forecast |
| **G2** Trade-offs | Open trade-offs the council couldn't settle |
| **G3** Spec freeze | Spec, design, work orders, and executable acceptance checks |
| **G4** Acceptance | Each scenario against its evidence. Accept, or reject to build or spec. |
| **G5** Outcome | Did it move the success metric (engine-computed assessment)? Keep, iterate, roll back, or cancel (P27). |

**Twins, suggest only (P28):** per consenting gate owner with history, the brief adds *"We think <name>'s twin would say: …"*. The human decides.

<!--
Planning is optional. Learn and G5 are always on for feature changes; bug fixes and chores may skip them with a written reason. G3 and G4 can never be auto-approved (P5). The canary is flag-based in Tier A and Argo Rollouts in Tier B. Twins come from the org chart in company-os/org/ (only Alex ze PM is real; the other 9 people are synthetic). A twin predicts from that person's own past gate decisions and PM notes, needs their consent, and never decides. Delegation is deferred (F19).
-->

---

## Council and clarify, sized to the problem

**Council.** Round 1 fans out, so no seat anchors on whoever speaks first. The PM seat synthesizes *agreed* and *open* items. Later rounds are moderated: only seats with open objections speak.
Standing seats: PM · UX · Architect · Performance/NFR · **Money-correctness** · **Analytics** · **Skeptic**. Label-triggered: **Privacy** (`pii`) · **Security** (`security`).

**Escalation to G2.** Each remaining open item becomes a decision card:

| Option | Held by | Argument | Cost implication |
|---|---|---|---|
| Round per line | Architect | Simpler code | Mismatches legacy |
| Round per period | Money seat | Matches oracle | One aggregation step |

- **Clarify:** ambiguities (errors, permissions, boundaries, rounding, periods) are answered from the Company OS with a citation, or asked of the PM
- **OpenSpec change** checked by a **readiness verifier**: a separate seat in a fresh process (P8), rubric score plus blocking checks
- **Right-sized:** max requirements / scenarios are 2 / 5 (low), 5 / 15 (medium), 10 / 40 (high)

<!--
Patterns: fan-out/fan-in for round 1, group chat with a manager for rounds 2+, a human for what remains. Right-sizing answers Birgitta Böckeler's critique of SDD tools. We are spec-anchored, not spec-as-source. K0 has the fast council (PM, architect, skeptic); the full council is F3.
-->

---

## Validation contract first

> "Defines correctness independently of implementation."

- A **validator seat**, separate from the builder (P8: a different seat in a fresh process), compiles each scenario into executable acceptance checks **before** any build
- Each check is tagged with its scenario ID and **must fail** on the current code. A check that already passes is flagged `vacuous`.
- G3 approves the spec **and** the checks together. The PM reviews runnable scenarios, not prose.
- After G3 the checks are **protected**: the builder implements against them and cannot change them
- A builder that thinks a check is wrong must **abstain** and ask. It can't edit the check.

<!--
This is the single most important guard against "plausible but wrong". It comes from Factory.ai's Missions write-up and from test-first practice. The must-fail-first check is built (engine/validation/contract.ts) and the benchmark's vacuous-test fixture proves it catches one.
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
The oracle-blindness idea comes from NTT's self-correcting agent: the verifier never reveals the stored value, so corrections have to come from the source. Built in K0: worktree, secret / protected-path / oracle-reference / scope scans, handoff re-verification. Policy packs and the health ratchet arrive with later changes.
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
| Grades its own homework | Author ≠ reviewer seat: a fresh process with a different prompt (P8). A different model when one is allowlisted. |
| Bloat and reinvented primitives | Net-LOC discipline, duplication check, efficiency scorer |
| Context rot in long sessions | A fresh process per call, scoped context packs |

<!--
This slide answers the posting line "you have a clear view of where AI output fails and how you design around it". Every row maps to a rule in doc 04 or doc 14. All seats run on Opus today, so P8 rests on seat lineage; the audit records which basis applied.
-->

---

## Non-functional review: same pattern, more labels

**label → council seat + mandatory reviewer + policy pack → deterministic check.** No new states or gates (P23, P24).

| Label | Seat / reviewer | Pack | Deterministic check in verify | Spec must contain |
|---|---|---|---|---|
| `pii` | privacy | `privacy` | Data-classification tag on every new column | Data inventory |
| `security` | security | `security` (extends `owasp-api`) | `npm audit`, plus the secret scan (P6) | Threat model (STRIDE-lite) |
| `ui` | UX | `accessibility` (WCAG 2.2 AA) | DESIGN.md token conformance | Empty, error, loading states |
| `perf` (auto on routes) | performance/NFR | `performance` | Load smoke: p95 vs budget and base, ≤ 10% worse | NFR targets as scenarios |
| `data-migration` (auto) | architect | `resilience` | Migration up → down → up | Rollback plan, RPO / RTO |

- Existing packs still apply: tenancy · money · owasp-api · observability · analytics · coding standards. A violation **blocks** the stage.
- **Traceability** (any gap blocks G4): intent → requirement → scenario → work order → commit → evidence → gate → decision → deploy
- **Compliance:** per-change evidence mapped to SOC 2 and ISO 27001 controls. Evidence support, not certification.

<!--
Doc 12 §9, F17. Profiles can't relax P23, the same as P2 for money and tenancy, and autonomy never relaxes them. Privacy-law coverage (GDPR, PIPEDA, CCPA/CPRA, Quebec Law 25) is a hypothesis until legal confirms (Q-I1). The axe accessibility check is deferred until a headless browser exists (Q-I4).
-->

---

## Release by canary, judge by outcome

- **Flags (P25):** every feature change ships behind a registered flag with an owner and an expiry. A flag past expiry, or at 100% too long, auto-creates a cleanup change (the debt guard).
- **Canary by default, both tiers (P27):** Tier A widens a flag from a test tenant to named locations to all. Tier B uses Argo Rollouts, 10% → 50% → 100%. Each step checks error rate, p95, and guardrails. A failed step rolls back automatically and opens an incident.
- **A/B tests (P26, optional):** pre-registered at G3, randomized by **location**, never by user. The readout is computed by code. Agents never report significance.
- **Post-release assessment at G5:** the engine computes metric vs target, guardrails, adoption, escapes, and cost. The learn seat explains it, and the human decides.
- **North star:** a feature change counts only after its assessment exists

<span class="small">Tier B delivery path (optional)</span>

```mermaid
flowchart LR
    A["G4 accept"] --> B["Forgejo PR → CI"] --> C["k3d staging (Argo CD)"] --> D{{"R1 release"}} --> E["canary → prod"] --> F["SLO alert → rollback"]
```

<span class="small">Tier A (default) needs only Node. Tier B is optional, needs Docker via Colima, and makes DORA and MTTR real. Its demo defect is seeded and labelled.</span>

<!--
Doc 12 §10, doc 11 §3.1, F18. The canary covers the deploy; the flag covers the feature. In the POC, traffic comes from a synthetic generator (Q-D3), labelled synthetic and never counted as evidence. Tier B demo: a slow rollup passes the pre-merge gates, then a latency alert fires in "prod"; the engine opens an incident, rolls back, and creates a hotfix intent.
-->

---

## Autonomy, profiles, and templates

| Level | Human does | Promoted when (last ≥5 accepted) |
|---|---|---|
| L0 | All gates | Default |
| L1 | G2 skipped on consensus | Zero escapes, first-pass ≥ 60% |
| L2 | G1 auto when triage is confident | And 30-day rework ≤ 10% |
| L3 | G3 sampled at 30% | Over ≥10 changes. **Never for money, tenancy, or NFR labels.** |

- G4 and G5 are **never** automatic. An escape or a revert **demotes** the area automatically.
- **Profiles** (`fast` / `standard` / `thorough`, per-field overrides): budget and pause-or-degrade, council seats and rounds, planning, loop caps, reviewer breadth, G2 policy, release flag, learn window
- **Models:** every profile is Opus-only today, so the degrade ladder's model step is a no-op. The ladder drops extra rounds, then reviewers beyond the mandatory set, then blocks.
- **Templates are configuration:** versioned Markdown (`fields` → form, `requiredSections` → checked on agent output). Running changes pin `id@version`. Changing the process means editing a template, not code.

<!--
Autonomy follows GitLab's advice: expand it only when there's evidence the controls work. Policy rules P1–P28 always win over profile settings. The cost forecast is shown at G1 as an expected and maximum range.
-->

---

## Company OS and semantic layer

- **Company OS:** a vault in git. Constitution, strategy, personas, glossary, **domain rules** (royalty, tenancy), NFR baseline, policy packs, event taxonomy, DoR/DoD, AI failure modes, and an **org chart** (10 people, 9 synthetic) for gate owners and twins. Seeded from public sources only, each file labelled sourced, inferred, or hypothesis.
- **Semantic layer:** one definition per metric and entity (`m.royalty_base`, `m.lead_conversion`, …), so revenue means the same thing in specs, rollups, events, and dashboards
- **Context layer (designed, F5):** a local **context broker (MCP)** serves each seat a scoped **context pack**. Every item carries provenance (file@commit), owner, **freshness**, and applicable policies. Today the packs are a static manifest.
- Stale critical context → the agent abstains. Gaps found → retro proposals to the foundation.
- Synthetic personas and synthetic people are hypotheses and never count as evidence

> "Both consume context. Neither produces it." Start with the foundation.

<!--
This connects to ServiceMinder's own line, "AI is only as good as the data underneath it", and to their point about network benchmarking needing consistent definitions. Company OS status: drafted, unreviewed.
-->

---

## The factory builds itself

- **K0 kernel, built by hand and kept small:** state machine, policy core (P1, P3–P6, P8), gate runner, agent runner, CLI gates. Just enough to run one change end to end.
- After that, **every factory improvement is a change through the factory** (`target: factory`), interleaved with demo-app changes on the same board
- **Build with N, ship N+1:** the factory runs from a pinned release. A new version activates only after G4 and a passing **factory benchmark**.
- **The benchmark today catches 5/5 planted defects** against real guardrail code: rounding bug, missing RLS, vacuous test, scope violation, planted secret
- **Kernel paths** carry `factory-kernel`: `thorough` profile, all gates mandatory, autonomy **L0 forever**, and never `bench/` plus policy code in one change (P18)

<span class="small">Details: docs/18-self-hosting-factory.md</span>

<!--
This is dogfooding with a safety net. The factory never modifies the version that's currently running it, and changes to the kernel get the strictest treatment in the system. K0 exit: A1 and F1 reach done through the CLI, then K0 is tagged factory/v0.
-->

---

## Metrics: thin, exact, paired

**North star:** accepted changes per week that survive 30 days with no revert, hotfix, or escaped defect. A feature change counts only after its post-release assessment.

| Metric | Counter-metric |
|---|---|
| M1 unplanned human touches per accepted change | M7b escape rate |
| M2 acceptance rate (pending shown separately) | M9 30-day rework |
| M4 lead time p50/p90 (agent vs human wait) | M9 rework |
| M8 spec defect rate (the "ambiguity tax") | M4 lead time |
| M11 cost per accepted change, M11w waste ratio | M7b escape rate, M2 acceptance |

- Every metric is computed from events, never self-reported. Raw counts next to rates, segmented by profile.
- **LLM-as-judge trace scorers** are read as trends, never as gates
- We deliberately don't track lines of code, PR counts, or tool usage

<!--
Sources: prompt2bot on subordinate metrics, Warp on trace scorers, GitLab on reporting rules. Each metric has a formula and an event source in doc 13.
-->

---

## Also designed

| Area | One line |
|---|---|
| **Scoring** (doc 19) | Pluggable models (RICE, WSJF, ICE, Kano, …). Agents propose inputs with evidence, and the engine computes the score (P19). |
| **Work hierarchy** (doc 20) | Theme → epic → feature → story → task, plus bugs. No orphans, or G3 blocks (P20). |
| **Incidents** (doc 21) | Mitigate first, human-approved actions (P21), freeze on SEV1/2 (P22), postmortem → changes |
| **Operating cadence** (doc 22) | Intake from Slack, Linear, and GitHub as drafts. A night shift with a morning gate queue. |
| **Jobs-to-be-Done** (being added) | Job maps and outcome statements. Opportunity scoring is deferred until real survey data exists. |

<!--
All of these are design only. They're listed so the audience knows the scope exists, not to claim it works. They ship through the factory as F10–F16 when retro evidence asks for them.
-->

---

## Cost and what's next

| Phase | Scope | Status |
|---|---|---|
| Phase 0 | Repo, Company OS seed, templates, profiles, demo seed + oracle | **done** |
| Phase 1 (K0) | Engine, policies, runner, budget, gate runner, CLI gates, benchmark | **done** (exit run in progress) |
| Phase 2–4 | Control plane, full council, clarify, validation contract, reviewers | through the factory (F1–F4) |
| Phase 5 | Run A1 → A3, NFR review (F17), release control (F18), package | next |
| Phase 6 (stretch) | Tier B delivery stack and seeded-incident demo | stretch |

| Spend | Value | Basis |
|---|---|---|
| Must-ship model spend (A1–A3) | $25–50 | forecast |
| Building K0 so far | about **$27** of a **$100** budget | session total, not yet in the ledger |
| Factory runs so far | **$0.05** (A1 triage) | ledger |

<!--
Be honest: the estimates are rough, and F17 and F18 aren't estimated yet. Costs are list-price notional costs under a subscription login (Q-B2). Only Phase 0 and K0 are built by hand; everything after ships through the factory (doc 18).
-->

---

## What I'd measure in my first 90 days at ServiceMinder

- **Days 1–30, baseline.** Map where specs and decisions live today. Measure spec defect rate and rework on recent changes. List the undocumented legacy money rules.
- **Days 31–60, foundation.** Seed the Company OS with glossary, royalty and tenancy rules, and the event taxonomy. One semantic definition each for revenue, royalty base, and conversion.
- **Days 61–90, one area end to end.** Run a single product area through intent → council → spec → validation contract → canary → assessment, at autonomy L0.
- **Track:** M8 spec defects ↓, M1 unplanned touches ↓, M7b escapes stable at ~0, M9 rework ↓, human wait share visible
- **Earn autonomy** per area only when the numbers support it

<!--
This turns the POC into an operating plan. It's adoption by evidence, not a big-bang process change.
-->

---

<!-- _class: lead -->

# What it taught me

**PLACEHOLDER. TO FILL AFTER THE A1 / A3 RUN:** two sentences on what actually happened.

<span class="small">Not written yet on purpose. No lessons are claimed before the run.</span>

**Repo:** `<link TO FILL>` · **Walkthrough:** `<recording TO FILL>`

Design and POC proposal. K0 kernel built; first live run in progress. Any demo defect is seeded and labelled.

<!--
The posting asks for a link plus two sentences on what it taught you. Write these honestly after the real A1 and A3 runs, not before.
-->

---

<!-- _class: lead -->

# Appendix

---

## Appendix: system overview

```mermaid
flowchart TB
    CP["Control plane (localhost web app) · designed<br/>today: CLI gates"]
    EN["Workflow engine (Node) · built (K0)<br/>state machine · policies · budget · audit · telemetry · traces"]
    PM["PM factory<br/>intake · council · clarify · spec"]
    BF["Build factory<br/>builder · validators · reviewers (worktree)"]
    GR["Gate runner<br/>tests · parity · tenancy · scans · handoff re-verify"]
    RN["one fresh claude -p per agent call<br/>(model, budget, tools per seat)"]
    CTX["Company OS · semantic layer · context broker (MCP, designed) · OpenSpec · demo app"]
    CP -- "REST + SSE (designed)" --> EN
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
Rendering: diagrams are Mermaid code fences. They render on GitHub and in the editable `deck/intent-to-ship.pptx`, where they are rebuilt as native shapes. Marp doesn't render Mermaid itself, so for Marp output pre-render them with mermaid-cli (`npx @mermaid-js/mermaid-cli`).

Key design choice: the orchestrator is Node code, not an LLM. Claude Code subagents can't spawn subagents, so each agent call is a fresh headless process with its own model, budget cap, tool allowlist, and JSON schema.
-->

---

## Appendix: demo app and backlog

Mini franchise ops, grown only through the factory: REST + PGlite (real Postgres RLS) + a static web UI

| # | Intent | Labels | Profile |
|---|---|---|---|
| A1 | Tenant hierarchy and isolation | tenancy | thorough |
| A2 | Jobs and invoices per location | money, tenancy | standard |
| A3 | **Royalty calculation with legacy parity** ★ | money | thorough |
| A4 | Period close and invoice locking | money, tenancy | standard |
| A5 | Territories and lead routing | tenancy | standard |
| A6 | Network rollups, benchmarking, outliers | n/a | standard |
| A7 | Brand templates pushed to locations | tenancy | fast |

**Must-ship: A1–A3.** ★ is the showcase. Agents typically round per line instead of per period, and the oracle catches it.

<!--
REST instead of their GraphQL is a deliberate simplification for the POC, and the write-up will note it. PGlite gives real RLS without Docker. In the live run, triage added the security label to A1.
-->
