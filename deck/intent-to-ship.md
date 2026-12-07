---
# NOTE: v2 pitch deck. deck/intent-to-ship.pptx is generated from this file by deck/tools/build_v2.py (python-pptx); keep both in sync. Each slide names its layout pattern in a `<!-- pattern: name -->` comment; the patterns are defined in deck/SLIDE.md. The previous version (v1) is in deck/archive/.
marp: true
theme: default
paginate: true
size: 16:9
title: Intent-to-Ship. How a PM could run feature development with AI agents
style: |
  section { font-family: "Inter", "Helvetica Neue", Arial, sans-serif; font-size: 26px; color: #1a1a1a; background: #ffffff; padding: 48px 64px; }
  h1 { font-size: 46px; color: #0b3d5c; margin-bottom: 0.3em; }
  h2 { font-size: 34px; color: #0b3d5c; line-height: 1.2; }
  table { font-size: 21px; border-collapse: collapse; }
  th { background: #e8eef3; color: #0b3d5c; }
  th, td { padding: 4px 10px; border: 1px solid #c9d3db; }
  code, pre { font-size: 19px; background: #f4f6f8; color: #1a1a1a; }
  blockquote { border-left: 5px solid #0b7a75; color: #333; font-style: normal; }
  .small { font-size: 18px; color: #555; }
  .here { font-size: 16px; color: #555; letter-spacing: 0.02em; }
  .here b { color: #0b7a75; }
  .todo { color: #8a4b00; font-weight: bold; }
  section.lead h1 { font-size: 58px; }
---

<!-- _class: lead -->
<!-- pattern: cover -->

# Intent-to-Ship

### How a product manager could run feature development with AI agents, with humans deciding at the points that matter

A proposal and working prototype, written for ServiceMinder

<span class="small">Not affiliated with or endorsed by ServiceMinder. Public sources only. Everything runs on one laptop.</span>

<!--
Say: this is a proposal from a PM candidate, plus a working prototype of its core. It is not a ServiceMinder project and doesn't speak for the company. The deck goes from simple to complex in six acts: the problem, the idea, why you can trust it, how the PM runs the work, what it covers beyond code, and finally what is real today and how I'd start.
Note for reviewers: deck/intent-to-ship.pptx is generated from this Markdown by deck/tools/build_v2.py; the previous deck is in deck/archive/.
Source: README, docs/00-factory-design-spec.md.
-->

---

<!-- _class: lead -->
<!-- pattern: section-divider -->

# Act 1 · The problem

Who the platform serves, how a feature moves today, and what AI changed

<!--
Say: Act 1, the problem. This part covers the business this is designed for, how a feature moves today, what AI changed, and the new way it fails.
Transition slide only. It adds no new claims.
-->

---

<!-- pattern: kpi-row -->
## ServiceMinder runs thousands of franchise locations, so small bugs cost real money

- An operations platform for home and commercial service franchises: leads, scheduling, invoicing, payments, reporting
- **55+ brands** and **2,300+ franchise locations** run on it
- Each brand (the franchisor) collects **royalties** from its locations, calculated from real jobs and invoices
- Data belongs to a three-level hierarchy: portfolio → brand → location. A location must never see another's data.
- The platform is being **rebuilt from scratch**, and the new system has to match the old one's behavior exactly

<span class="small">Sources: getserviceminder.com (home, about, platform, pricing), ServiceMinder PM and Senior SWE job posts, ServiceMinder blog.</span>

<!--
Say: this is the world the proposal is designed for. Two facts make it unusual. First, money: royalties are computed from recorded work, and they carry contractual and disclosure weight. Second, tenancy: thousands of independent businesses share one system, and a leak between them is a trust failure. On top of that, the platform is being rewritten, so "the new code matches the old behavior" is the hard part.
Source: company-os/PRODUCT.md (public facts table), doc 01 §1.
-->

---

<!-- pattern: diagram -->
## Today a feature passes many hands, and each handoff adds waiting and loses context

```mermaid
flowchart LR
    I["Idea"] --> S["Spec"] --> D["Design"] --> B["Build"] --> Q["Test"] --> R["Release"] --> M["Did it work?"]
```

- Each arrow is a handoff: a meeting, a ticket, a wait
- The spec drifts from the code, and nobody updates it
- Business rules live in people's heads and in old code
- "Did it work?" is often never asked after release

<!--
Say: this is a generic picture of how most product teams work, not a claim about ServiceMinder's process. The cost isn't in any single step. It's in the handoffs: context gets lost, documents drift, and know-how stays with a few people. ServiceMinder's own blog names that last one: knowledge "goes with" the people who hold it.
Source: doc 01 §1 (pain point 10, knowledge concentration), doc 11 §1.
-->

---

<!-- pattern: statement -->
## AI made code cheap. Deciding what to build and checking it is now the bottleneck.

- AI agents can now write most of the code and tests
- ServiceMinder's own job posts say this: agents write most code, and engineers **specify, decide, and review**
- So the scarce work moves to the edges: **framing the problem** before the build, and **checking the result** after it
- A vague request used to cost a day of rework. Now it costs a confident, finished, wrong feature.

> The PM's job shifts from writing tickets to framing problems and owning the correctness of what agents build.

<!--
Say: when code is cheap, the expensive part is knowing exactly what to build and knowing whether what came back is right. That is product work. The ServiceMinder posts say engineers specify, decide, and review while agents write most of the code, and that release gates should block bad releases without relying on human review. This deck is a system for doing that shift on purpose.
Source: doc 01 §1 (engineering challenges table, "what the PM role asks for").
-->

---

<!-- pattern: paired-rows -->
## AI's new failure is code that looks right and is wrong, at a cost nobody sees

| Risk | A concrete example |
|---|---|
| **Plausible but wrong** | Royalty rounded per invoice line instead of once per period: off by a cent, on 4 of 12 legacy test cases |
| **Data leak** | A query that forgets the tenant filter and shows one location another's invoices |
| **Grading its own homework** | The same AI writes the code and says the code is fine |
| **Claims it ran things** | "All tests pass", when the tests never ran |
| **Invisible cost and reasons** | No one can say what a feature cost, or why a decision was made |

<!--
Say: these are the failure modes the whole design is built around. The rounding example is real in this prototype: the legacy rule is "round once on the period total", and per-line rounding gives a different answer on 4 of the 12 parity fixtures. Each later slide answers one or more rows of this table.
Source: demo-app/legacy/RULES.md rule 3 (fixtures R02, R04, R05, R12), company-os/process/ai-failure-modes.md, doc 01 §1.
-->

---

<!-- _class: lead -->
<!-- pattern: section-divider -->

# Act 2 · The idea

Intent, AI roles, five human gates, and an engine that runs the process

<!--
Say: Act 2, the idea. This part covers the shape of the idea: the intent, the AI roles, the five gates, and the engine.
Transition slide only. It adds no new claims.
-->

---

<!-- pattern: card-grid -->
## The idea: the PM writes the intent, AI roles do the work, humans decide at five gates

- **Intent:** a one-page statement of the problem, who has it, the evidence, and what's out of scope
- **The factory:** a set of specialised AI roles (product, architecture, skeptic, spec writer, builder, reviewer, …) that turn the intent into tested code
- **Gates:** five named points where a human decides: Framing, Trade-offs, Spec freeze, Acceptance, Outcome
- **The engine:** plain code, not an AI, moves the work from step to step and enforces the rules
- Everything the factory knows about the company comes from one shared source: the **Company OS**

> Agents do the creative work. Code owns the process. Humans make the decisions.

<!--
Say: this is the whole proposal in one slide. The PM's main artifacts become the intent and the gate decisions. The AI roles are called "seats" in the docs, like seats at a table. The engine is deterministic code, which is the key to trusting it. The Company OS is the company's written knowledge, introduced in plain words here and in detail later.
Source: README "What it is", doc 00, doc 03 (DesDcsn1, DesDcsn2), doc 04 §3.
-->

---

<!-- pattern: layer-stack -->
## The factory has seven layers, and each one rests on the one below it

```mermaid
flowchart BT
    L1["1 · Company context<br/>Company OS (the facts) → semantic layer (shared definitions) → context packs (who reads what)"]
    L2["2 · Rules and state<br/>engine, policy rules, profiles, budgets, templates"]
    L3["3 · Planning and portfolio<br/>where work comes from, work hierarchy, sizing, ranking, the weekly rhythm"]
    L4["4 · Work<br/>AI roles, discussion, spec, tests, build, checks, review"]
    L5["5 · Human decisions<br/>five gates, questions from agents, gate owners, digital twins, autonomy"]
    L6["6 · Release and learning<br/>flags, canary, experiments, outcome review, incidents, retro"]
    L7["7 · Visibility<br/>audit trail, telemetry, cost ledger, metrics, control plane (planned)"]
    L1 --> L2 --> L3 --> L4 --> L5 --> L6 --> L7
```

<!--
Say: this is the map for the rest of the deck. Read it bottom up. Layer 1 is what the factory knows about the company, in three parts: the Company OS holds the facts, the semantic layer gives each business number one definition, and context packs decide which AI role reads what. Layer 2 is the rules that constrain everything. Layer 3 is the PM's portfolio work: deciding what enters the factory, how big it is, and in what order. The AI work in layer 4 is only as good as the three layers under it. Human decisions sit on top of the work, release and learning on top of decisions, and visibility on top of everything. Each slide from here on shows a small "you are here" strip with this map.
Source: doc 00, doc 03 §1, doc 10 §1, doc 17 §2 (foundation → semantic → context), doc 19, doc 20, doc 22 §1–§2.
-->

---

<!-- pattern: diagram -->
## Every change follows the same path, with five named human decisions

<span class="here">Act 2 · The idea &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › <b>4 Work</b> › <b>5 Decisions</b> › <b>6 Release</b> › 7 Visibility</span>

```mermaid
flowchart LR
    I["Intent"] --> T["Intake:<br/>label risk, forecast cost"] --> FR{{"Framing"}} --> C["AI roles discuss"] --> TO{{"Trade-offs"}}
    TO --> S["Spec + tests"] --> SF{{"Spec freeze"}} --> B["Build, check, review"] --> AC{{"Acceptance"}}
    AC --> R["Release to a few locations"] --> OC{{"Outcome"}}
```

| Gate | The human decides |
|---|---|
| **Framing** | Is this the right problem, at this risk level and cost forecast? |
| **Trade-offs** | Which option wins where the AI roles disagree? |
| **Spec freeze** | Is this exactly what we mean, including the tests? |
| **Acceptance** | Does the evidence show every scenario works? |
| **Outcome** | After release, did it move the metric? Keep, iterate, or roll back. |

<!--
Say: every change, big or small, takes this path. Intake is an AI triage role that tags risk labels like "money" or "tenancy" and forecasts cost. The five hexagons are the human gates. Trade-offs only appears when the AI roles disagree. Spec freeze and Acceptance can never be skipped or automated, even for the smallest change.
Source: doc 04 §1–§3 (states G1_framing … G5_outcome), P5 (G3/G4 never auto-approved), P27 (Outcome for feature changes).
-->

---

<!-- pattern: table -->
## Everyone has one clear job, and the process itself is run by code

<span class="here">Act 2 · The idea &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › <b>4 Work</b> › <b>5 Decisions</b> › 6 Release › 7 Visibility</span>

| Who | Does | Never does |
|---|---|---|
| **PM** | Writes intents, decides at gates, owns the outcome | Writes the code |
| **AI roles** | Discuss, write specs and tests, build, review | Move work forward, approve anything |
| **Engineers** | Own architecture, review risky trade-offs, guard the kernel | Retype what an agent can write |
| **Engine (code)** | Moves work, enforces rules and budgets, records everything | Make product decisions |

- Each AI role is a fresh, separate process with its own instructions, tools, and spending cap
- The roles that check work are never the ones that wrote it

<!--
Say: the table is the operating model. The PM moves up to framing and judgment, engineers keep the hard technical calls, and the engine holds the process together. Each AI call is a new headless process, so no role drags stale context from an earlier task. Today every role runs on the same model (Opus), and separation comes from different roles and prompts.
Source: doc 03 (DesDcsn2, seats table), doc 11 §1, P1 (agents never transition state), P8 (segregation of duties).
-->

---

<!-- pattern: step-flow -->
## Several AI roles debate each change; only real disagreements reach a human

<span class="here">Act 2 · The idea &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › <b>4 Work</b> › <b>5 Decisions</b> › 6 Release › 7 Visibility</span>

- **Round 1:** each role writes its position alone, so nobody anchors on whoever spoke first
- **Synthesis:** the product role merges them into "agreed" and "still open"
- **Later rounds:** only roles with open objections speak again
- **Leftovers become trade-off cards:** options side by side, who holds each, and why
- The PM picks one option per card at the **Trade-offs** gate

<span class="small">Real example: on the first live feature, the PM decided 3 trade-off cards (error mapping, route wiring, scan width) in one sitting.</span>

<!--
Say: this is the "council". Standing roles include product, UX, architecture, performance, money-correctness, analytics, and a skeptic whose job is to find how it breaks. Labels add roles, for example privacy for personal data and security for new endpoints. The prototype runs a smaller three-role council today; the full one is a planned factory change.
Source: doc 03 §council protocol, doc 01 §3 (fan-out, group chat with manager), work/A1-tenancy/gates/G2.json (choices S-1, S-2, S-3). Full council is F3.
-->

---

<!-- pattern: step-flow -->
## A small example: a status page, from a one-page intent to tested code

<span class="here">Act 2 · The idea &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › <b>4 Work</b> › <b>5 Decisions</b> › 6 Release › 7 Visibility</span>

| Step | What happens |
|---|---|
| **Intent** | "The demo app has no page a person can open. Add one styled home page with a live status badge." |
| **Intake** | Labelled `ui`, low risk, run in the lightweight mode with a **$3 cap** |
| **Framing → Spec freeze** | Three AI roles agree a spec: page works at phone width, badge matches the health check, colors only from the app's **design system** (its approved colors and fonts) |
| **Build → Acceptance** | The builder writes the page; checks run; the PM ticks each scenario against evidence |

<span class="small">**Real result:** forecast $1.50, actual $3.39 (ledger). Sent back once at Acceptance: a browser check found the header clipped at 360px, which the static tests had missed.</span>

<!--
Say: this is the simplest possible change, chosen to show the loop end to end. The PM writes one page; the factory turns it into a spec with testable scenarios, then into code, and the PM checks the evidence. The cost is a forecast only. When it runs, the real number comes from the ledger and replaces the forecast here.
Source: backlog/A0-app-shell.md (intent, fast profile, $3 cap, forecast $1–3), doc 18 §4 row 1a. Backlog ID A0.
-->

---

<!-- _class: lead -->
<!-- pattern: section-divider -->

# Act 3 · Why you can trust it

Written context, a rule engine, tests frozen first, and checks the builder cannot fake

<!--
Say: Act 3, why you can trust it. This part covers why the output can be trusted: shared context, a rule engine, frozen tests, blind checks, and separate review.
Transition slide only. It adds no new claims.
-->

---

<!-- pattern: table -->
## Trust starts with what the AI reads: one written source of company truth, the Company OS

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; <b>1 Context</b> › 2 Rules › 3 Plan › 4 Work › 5 Decisions › 6 Release › 7 Visibility</span>

| Area | What it holds | Example |
|---|---|---|
| **Principles** | A one-page constitution every AI prompt starts with, plus product facts, constraints, speed and safety baselines | "Integer cents everywhere. One rounding point per calculation." |
| **Strategy and customers** | Vision, non-goals, 5 personas, 5 jobs to be done (what each persona is trying to get done) | Non-goal: "Payments are recorded, never processed" |
| **Domain rules** | Royalty math, tenancy, money handling, a glossary | "One rounding point per location per period. Never round per line, then sum." |
| **Policies and process** | Privacy, security, accessibility, performance, recovery; definitions of ready and done | "Every new column is tagged with its data class" |
| **Decisions and people** | Past decision records, an org chart that says who owns which gate | "The security lead owns tenancy specs" |

- **Why:** every AI role reads the same version of the truth, so it cites a rule instead of guessing one, and asks the PM when the rule is missing
- **Who keeps it true:** each file names an owner, a source, a review date, and a confidence label. Agents can only *propose* edits, through a normal change that the owner approves.

<span class="small">Plain files in git, about 40 today, drafted from public pages only and not yet reviewed. Personas and job maps are labelled hypotheses, never evidence.</span>

<!--
Say: this is layer 1, the foundation. ServiceMinder's own blog says "AI is only as good as the data underneath it", and the factory's agents fail mostly by guessing domain rules. The Company OS is the company's written memory: an Obsidian-style vault in the repo, so people can read it and git can version it. Every file carries owner, source, reviewBy, status, and a confidence of sourced, inferred, or hypothesis. A weekly job flags stale files to their owner. A file past its review date is flagged when it is served, and a role that depends on a stale critical rule must stop and ask. The PM owns most of it today; at a real company the owners would be the people who hold the knowledge, which is why the 90-day plan starts by writing it down with them.
Source: doc 10 §1–§4 (form, elements, hygiene rules, seed), doc 10 §2.1 (job maps), doc 10 §2.2 (org chart), doc 16 §4 (constitution), company-os/INDEX.md, company-os/constitution.md, company-os/strategy/non-goals.md, company-os/domain/rules/royalty.md R3, docs/IMPLEMENTATION-STATUS.md (Company OS seed: in progress, 38 files at last count, draft and unreviewed), doc 01 §1 (pain point 8).
-->

---

<!-- pattern: card-grid -->
## The semantic layer gives every business number one definition, so "conversion" means the same thing everywhere

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; <b>1 Context</b> › 2 Rules › 3 Plan › 4 Work › 5 Decisions › 6 Release › 7 Visibility</span>

- **Three small files:** metrics (8 today), entities such as location, invoice, and royalty period (14), and the dimensions you can slice by, such as brand, territory, and month (6)
- Each definition has a **stable ID**. Intents, specs, experiments, dashboards, and the outcome review all point at the ID, never at their own formula.

```yaml
id: m.lead_conversion
label: Lead conversion rate
description: Share of leads in the period that became at least one job
measure: count(distinct job.lead_id) / count(lead)
grain: [franchisee, week]
caveats: [Cohort by lead created date, so recent weeks rise as leads convert later.]
```

- So a spec that says "raise lead conversion" and the outcome review that checks it later compute **the same number**
- Royalty math is defined here too, with its rounding rule, so the spec, the code, and the reports cannot disagree

<!--
Say: network-wide benchmarking only works when every location measures the same things the same way. That is ServiceMinder's own point, and it is a semantic-layer problem. The format follows dbt MetricFlow and Cube, kept as plain YAML. The example is copied from company-os/semantic/metrics.yaml, abridged; its confidence is "inferred", because the formula is reasoned from public pages, not from the real product. "Active locations" is marked a hypothesis: the activity threshold is a guess. Today the files are drafted, and the product, money, and analytics role prompts point at them (those roles read files with read-only tools). Serving them through context packs, and a check that rollups match these definitions, are designed, not built.
Source: doc 17 §1, §3 (semantic layer, S1, S2), seats/pm.md, seats/money.md, seats/analytics.md, company-os/semantic/metrics.yaml (8 metrics, m.lead_conversion, m.royalty_base, m.royalty_due), entities.yaml (14), dimensions.yaml (6), doc 11 §3.1 (outcome review uses semantic IDs), doc 13. Broker and checks are F5.
-->

---

<!-- pattern: diagram -->
## Context packs decide which AI role reads what, and the stack ends at the role

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › 3 Plan › <b>4 Work</b> › 5 Decisions › 6 Release › 7 Visibility</span>

```mermaid
flowchart LR
    OS["Company OS<br/>the facts"] --> SEM["Semantic layer<br/>shared definitions"] --> CP["Context pack<br/>this role, this step only"] --> R["AI role"]
    OS --> CP
```

| Rule | What it means |
|---|---|
| **Least context** | Each role gets only what its job needs: the money reviewer gets royalty rules and metrics, the UX role gets personas and the design system |
| **Deny wins** | The builder can never read the old system's stored answers, whatever else it is given |
| **Same start every time** | Every pack opens with the constitution, so the shared part is cached and cheaper on each call |
| **Every source recorded** | The pack lists each file it used, so any answer can be traced to its source |

<span class="small">**Built:** the engine assembles each call's pack (constitution first, product facts, the intent, the prior step's output), records its sources, and refuses any oracle file. **Planned:** a context service that serves the per-role lists with freshness and lineage. The per-role lists are written today but not yet enforced by code.</span>

<!--
Say: this is how the bottom layer reaches the work. The Company OS holds the facts, the semantic layer defines the numbers, and a context pack picks the few items a given role needs at a given step. Small packs mean fewer distractions and lower cost, and least privilege keeps the builder blind to the parity oracle. The docs call the planned piece a "context broker" serving a "context graph": a compiled map of rules, metrics, specs, code, and tests with typed links, which also powers traceability. Today the per-seat manifest in company-os/context/packs.yaml is a static list that the broker will enforce; the engine's own pack builder is what runs now. Each pack has a 60,000-token budget.
Source: doc 17 §2 (three layers), §4 (context broker, rules C1–C4), §5 (context graph), company-os/context/packs.yaml (per-seat include and deny, denyByDefault demo-app/legacy/**, always: constitution), engine/orchestrator/context.ts (buildContextPack, constitution-first prompt, sources list, OracleLeakError), doc 16 §4, P9, P11. Broker is F5; graph swap is in docs/DEFERRED.md.
-->

---

<!-- pattern: card-grid -->
## A rule engine, not an AI, owns the workflow, so no agent can skip a step

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › <b>2 Rules</b> › 3 Plan › 4 Work › 5 Decisions › 6 Release › 7 Visibility</span>

- The engine is a **state machine**: a fixed list of steps and the allowed moves between them
- AI roles only hand back documents. Only the engine moves a change forward.
- **Policy rules** are code: for example, "Spec freeze and Acceptance are never automatic" and "a leaked secret always stops the change"
- The process is configuration: every document follows a versioned **template**, so changing the process means editing a file, not the engine
- Every move and decision goes into an append-only, tamper-evident **audit trail**

<!--
Say: this is the foundation of trust. An AI can't declare its own work done, because the AI never touches the state. There are 28 policy rules, and no profile setting or agent output can relax them. The audit trail is hash-chained: each line includes the hash of the previous one, so edits are detectable. Templates are Markdown files with a version, and a running change pins the version it started with.
Source: doc 04 §1–§4 (P1, P5, P6), doc 06 §1–§4, doc 14 §8 (audit store). Appendix B lists all policy rules.
-->

---

<!-- pattern: step-flow -->
## What "correct" means is written, tested, and frozen before any code exists

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › <b>4 Work</b> › <b>5 Decisions</b> › 6 Release › 7 Visibility</span>

- **Spec:** plain scenarios ("a franchisee asks for another location's data and gets nothing"), in an open spec format
- **Readiness check:** a separate AI scores the spec; below the bar, it goes back
- **Ask, don't guess:** unclear business rules are answered from the Company OS with a citation, or become a question to the PM
- **Tests first:** a separate role turns each scenario into a test that **must fail** on today's code
- **Spec freeze:** the PM approves spec and tests together; after that, the builder cannot change the tests

<span class="small">Real example: the first live feature's spec scored 88 against a bar of 90 and went back; it passed at 92. Its 18 test files all failed on the old code, as required.</span>

<!--
Say: this is the most important guard against "plausible but wrong". The definition of done is fixed before the builder starts, by someone other than the builder. A test that already passes on old code proves nothing, so the engine rejects it as vacuous. If the builder thinks a test is wrong, it has to stop and ask; it can't edit the test.
Source: doc 16 (OpenSpec, clarify §3), doc 14 §1 (validation contract), P11 (abstain), P16 (validation contract first), work/A1-tenancy/spec.json (readinessScore 92, threshold 90, must-fail-first: 18 files), audit waiver note (88/90).
-->

---

<!-- pattern: diagram -->
## The builder works in a sandbox, and the engine re-runs every check itself

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › <b>4 Work</b> › 5 Decisions › 6 Release › 7 Visibility</span>

```mermaid
flowchart LR
    W["Work order:<br/>one small task,<br/>allowed files only"] --> B["Builder in a<br/>separate copy of the code"] --> H["Builder's report:<br/>'done, tests pass'"]
    H --> E["Engine re-runs everything:<br/>tests, tenant-leak, protected files,<br/>secret scan, scope"]
    E -- "fail, with the reason" --> B
    E -- "pass" --> R["Reviewer"]
```

- The builder's report is treated as a claim, never as proof
- Retries are capped. Repeating a failed attempt stops the change.

<!--
Say: the spec is split into work orders, each a small task with the files it may touch. The builder works in a separate git worktree, a sandbox copy. When it says "done", the engine ignores the claim and runs every check itself. A failure goes back with a typed reason and the history of earlier attempts. On the first live feature the checks failed twice and passed on the third build loop.
Source: doc 12 §3 (work orders), doc 14 §3 (handoffs are evidence, not proof), P3, P12, P17, engine/gate-runner/, work/A1-tenancy/audit.jsonl (checks_fail ×2, checks_pass).
-->

---

<!-- pattern: statement -->
## The builder never sees the answers, so it cannot fake the royalty math

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › <b>4 Work</b> › 5 Decisions › 6 Release › 7 Visibility</span>

- A rewrite must match the old system. So we keep the old system's answers as a **parity oracle**: 12 royalty cases with known results.
- The builder is **blocked from reading** the oracle files
- When it gets one wrong, it learns *which case* and *what kind of mistake* ("rounding mismatch"), never the expected number
- So the fix has to come from the business rule in the spec, not from copying the answer

> The checker never reveals the stored value. Corrections come from the source.

<!--
Say: this is the showcase for a rewrite. If the builder could see the expected numbers, it could hard-code them and pass. Blocking the folder and returning only a typed verdict forces it to get the rule right. The classic trap here is rounding per line instead of once per period, which fails 4 of the 12 cases. The read block is built and was verified with a live call; the royalty feature itself is a later backlog item.
Source: P9 (oracle blindness), doc 08, demo-app/legacy/ (12 fixtures, RULES.md), doc 01 §2 (NTT DATA "verifier never reveals the stored value"). Royalty feature is A3; full clarify/validation tooling is F4.
-->

---

<!-- pattern: card-grid -->
## A different AI reviews the work, and a human accepts it against evidence

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › <b>4 Work</b> › <b>5 Decisions</b> › 6 Release › 7 Visibility</span>

- The reviewer is a separate role in a fresh process. It never reviews its own code.
- Risky labels add mandatory reviewers: money, tenancy, privacy, security
- At **Acceptance**, the PM sees every scenario next to its evidence: test output, checks, review findings, cost
- A scenario with no executed evidence shows as **UNVERIFIED** and blocks acceptance
- Rejecting sends the change back to build or to spec, with a reason

<!--
Say: two separate safety nets. First, segregation of duties: the author is never the reviewer. Second, the human acceptance is about evidence, not a demo. "Unexercised means unverified": if nothing ran a scenario in the final build, it can't be accepted unless the PM waives it with a written reason.
Source: P8 (segregation of duties), P15 (unexercised = unverified), doc 14 §2, doc 04 §3 (G4 contents).
-->

---

<!-- pattern: paired-rows -->
## The factory itself is tested: it must catch five planted defects

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › <b>2 Rules</b> › 3 Plan › <b>4 Work</b> › 5 Decisions › 6 Release › 7 Visibility</span>

| Planted defect | Caught by |
|---|---|
| Royalty rounded per line | Parity check |
| New table without tenant isolation | Tenancy check |
| A test that passes on old code | "Must fail first" check |
| A change outside its allowed files | Scope check |
| A password in the code | Secret scan |

- **Result today: 5 of 5 caught.** Plus 5 "negative control" tests that prove each guard really blocks.
- Any change to the factory must catch at least as many before it ships

<!--
Say: who checks the checker? A benchmark of frozen, deliberately broken changes. Today it catches all five. Negative controls prove guards hold: the builder can't write to the oracle, a disallowed model or command is refused, an agent can't set state, a secret blocks the change. Every escaped defect in the future adds a new fixture.
Source: bench/ (5 fixtures), bench/bench.test.ts (5/5), engine/negative-controls.test.ts, doc 14 §9, doc 18 §5. npm run check:factory: 172/172 tests passed on 2026-12-06.
-->

---

<!-- pattern: table -->
## Rigor matches risk: labels like money or tenancy turn on stricter rules

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › <b>2 Rules</b> › 3 Plan › 4 Work › <b>5 Decisions</b> › 6 Release › 7 Visibility</span>

| Profile | Budget cap | AI roles discussing | Spec bar | Typical use |
|---|---|---|---|---|
| **Fast** | $3 | 3 | 70 / 100 | A small page, copy, a chore |
| **Standard** | $10 | 6 | 80 / 100 | Most features |
| **Thorough** | $30 | 7, plus planning | 90 / 100 | Money, tenancy, anything risky |

- A **profile** sets cost, depth of discussion, retry limits, and how many reviewers look
- Labels like `money` or `tenancy` force extra gates, reviewers, and checks, whatever the profile says

<!--
Say: not every change deserves the same ceremony. The PM picks a profile at Framing and can override single fields. But labels win: a money or tenancy change always gets Trade-offs, Spec freeze, Acceptance, the money or tenancy reviewer, and the parity and tenant-leak checks. Today all profiles use the same model (Opus); the docs describe cheaper models for low tiers as an option, not in use.
Source: doc 05 §2 presets, profiles/*.json (budget 3/10/30, readiness 70/80/90), P2 (money/tenancy), AGENTS.md (Opus-only).
-->

---

<!-- _class: lead -->
<!-- pattern: section-divider -->

# Act 4 · How the PM runs the work

Intake, breakdown, sizing, prioritization, and the weekly rhythm

<!--
Say: Act 4, how the PM runs the work. This part covers how the PM runs the work day to day: where work starts, how it breaks down, sizing, ranking, and the week.
Transition slide only. It adds no new claims.
-->

---

<!-- pattern: table -->
## Work starts where people already are, and nothing enters the factory without the PM's Framing

<span class="here">Act 4 · How the PM runs the work &nbsp;|&nbsp; 1 Context › 2 Rules › <b>3 Plan</b> › 4 Work › <b>5 Decisions</b> › 6 Release › 7 Visibility</span>

| Where it starts | What it becomes |
|---|---|
| **The PM writes an intent** (today: a one-page file, submitted from the command line) | A draft change |
| **A Slack message:** "@factory bug: royalty total off for location 12" | A draft bug, with the message as evidence and the reporter recorded |
| **A Jira or Linear issue** labelled for the factory | A draft feature or bug, placed under its parent initiative |
| **A GitHub comment** from an allowed user | A draft, or an answer to an open question from an agent |

- Every draft goes through intake: an AI triage role adds risk labels, a size, and a cost forecast, and **sends thin intents back** for more evidence
- **Nothing skips Framing.** A draft from any tool waits for the PM to approve, revise, or reject it.
- Support, design, and franchisor-facing staff can start work the same way. They don't need a new tool.

<span class="small">Today: the first live feature started as an intent file in the backlog folder. The Slack, Jira, Linear, and GitHub triggers are designed, not built.</span>

<!--
Say: developers and support staff don't want another dashboard, so the factory should listen where they already talk. Adapters turn messages into drafts, never into running work. Light decisions (Framing, Trade-offs, a clarifying question) could later be answered from Slack or Linear; Spec freeze and Acceptance stay in the control plane because they need the full evidence view. Incident follow-ups arrive the same way, as drafts with a required parent.
Source: doc 22 §1 (inbound triggers, guardrails), doc 03 §6 (adapter interface; only local-kanban built), doc 11 §1 (triage rejects thin intents), backlog/A0-app-shell.md, backlog/A1-tenancy.md, engine/cli.ts (new, submit). Inbound triggers are F13.
-->

---

<!-- pattern: diagram -->
## Big goals break down into changes the factory can build, and every piece traces back up

<span class="here">Act 4 · How the PM runs the work &nbsp;|&nbsp; <b>1 Context</b> › 2 Rules › <b>3 Plan</b> › <b>4 Work</b> › 5 Decisions › 6 Release › 7 Visibility</span>

```mermaid
flowchart LR
    T["Theme<br/>'Trustworthy money'"] --> E["Initiative<br/>'Royalties from recorded work'"] --> F["Feature = one change<br/>'Royalty calculation with parity'"]
    F --> S["Story and scenarios<br/>inside the spec"]
    F --> W["Tasks<br/>= work orders"]
```

| Level | Who decides | Example from the demo backlog |
|---|---|---|
| **Theme** | PM sets a share of capacity, reviewed each quarter | Trustworthy money · Tenant-safe platform · Network visibility · Factory capability |
| **Initiative** | PM approves the split at Framing | "Royalties from recorded work" → jobs and invoices, royalty parity, period close |
| **Feature** | Five gates | Tenant isolation was one feature, one change |
| **Bug, spike** | Bugs take the fast lane with a test that fails first; spikes are time-boxed research with no merged code | |

- **No orphans:** every task traces to a story, every story to a feature, up to a theme. A gap blocks Spec freeze.
- Maps to Jira, Linear, or Azure DevOps names by configuration, so changing tools doesn't change the factory

<!--
Say: this is the portfolio view a PM already knows: themes, epics, features, stories, tasks. The difference is that each level has a factory meaning. A feature is exactly one change with the full lifecycle. A story is a requirement inside the spec, and its acceptance criteria are the testable scenarios. A task is a work order. The capacity split per theme (for example 40% money, 25% tenancy, 15% network, 20% factory) is the doc's illustration, not a decision. Today the kernel supports a flat parent field and the bug type, which is enough for the first features; the full tree and rollups are designed.
Source: doc 20 §1–§9 (hierarchy, per-type rules, capacity allocation §4, P20 no orphans, adapter mapping §8, example §9), templates/theme.md, epic.md, bug.md. Work hierarchy is F11. Examples map to A2, A3, A4 (TH-1, E-2).
-->

---

<!-- pattern: table -->
## Sizing: the factory forecasts cost up front, and the budget pauses for a human when it runs hot

<span class="here">Act 4 · How the PM runs the work &nbsp;|&nbsp; 1 Context › <b>2 Rules</b> › <b>3 Plan</b> › 4 Work › <b>5 Decisions</b> › 6 Release › 7 Visibility</span>

| Step | What happens | Real example: tenant isolation |
|---|---|---|
| **Intake** | Triage rates complexity and forecasts a cost range | Complexity **high**, forecast **$6 expected, $10 max** |
| **Framing** | The PM sees the forecast next to the budget and can change either | Approved on the thorough profile with a **$10 cap** |
| **Planning** | Big work is sliced into small, ordered pieces; each task is small or medium | Kept as a single slice |
| **During the run** | Every AI call is charged to the change's ledger. At 80% the change **pauses** for a human. | Paused; the PM raised the cap to $20 with a written reason |
| **After** | Forecast vs actual is compared, so the next forecast improves | Actual **$13.28**: over the forecast, under the hard ceiling |

- **Appetite instead of estimate (optional):** the PM decides what a problem is *worth*, and the scope is cut to fit. When the appetite runs out, ship what's accepted, re-shape, or drop it.
- Running out of budget is a signal to **simplify the spec**, not to retry. No one can pass the hard ceiling silently.

<!--
Say: in an AI-native team, effort moves from typing code to specifying, reviewing, and deciding, so sizing counts AI cost, human minutes, and lead time, not developer days. The first live feature overran its forecast by more than double. That is a real finding: the spec missed the readiness bar once and needed another loop, which is exactly what the pause is for. The raise is in the audit trail as a waiver with the reason "spec missed readiness 88/90; one more spec loop plus build and review need headroom". The hard ceiling is 1.25 times the cap ($25 here). Other sizing models (t-shirt, points, person-weeks, slice counts with throughput forecasts) are configurable.
Source: doc 05 §1–§4 (complexity, budget, threshold, forecast), doc 19 §4 (sizing models, appetite §4.1, NoEstimates §4.2, re-sizing after Spec freeze), templates/plan.md, P4 (ceiling), P14 (exhaustion is a signal), work/A1-tenancy/triage.json (complexity high, forecast 6/10), intent-meta.json (cap override $10), plan.md (single slice), audit.jsonl (waiver, $10 → $20, ceiling $25), state.json (spent $13.28).
-->

---

<!-- pattern: table -->
## Prioritization: AI proposes the inputs with evidence, the PM confirms them, and code computes the rank

<span class="here">Act 4 · How the PM runs the work &nbsp;|&nbsp; <b>1 Context</b> › 2 Rules › <b>3 Plan</b> › 4 Work › <b>5 Decisions</b> › 6 Release › 7 Visibility</span>

| Scoring model | Good for | Here |
|---|---|---|
| **RICE** (reach, impact, confidence, effort) | Many customer requests | Default for the demo app. Reach can be pre-filled from the company's data, such as locations using invoicing. |
| **WSJF** (cost of delay over job size) | Platform and enabler work | Default for the factory's own backlog |
| **MoSCoW, then RICE** | Scoping one release | Must / Should / Could first, then score within each |
| **Kano, opportunity score** | Delight; under-served customer outcomes | Need real interviews or surveys. Disabled until they exist. |

- **The AI never sets the score.** It proposes each input with evidence and a confidence; synthetic-persona evidence caps confidence at low.
- **Hard rules beat scores:** dependencies, risk labels, and work-in-progress limits. A manual pin needs a written reason.
- Switching models re-ranks the backlog with no code change, and every ranking records which model produced it

<span class="small">Today the order is fixed by dependency: tenant isolation first, because every later feature stores data per location; then the status page; then the board and gate pages; then jobs and invoices; then the royalty showcase.</span>

<!--
Say: prioritization is configuration, not opinion hidden in a spreadsheet. A model file names its inputs, scales, and formula; the formula is parsed, never executed as code. The outcome review later compares predicted impact with the measured outcome, so the estimates get calibrated over time. A compare view can show RICE and WSJF side by side, which is useful with stakeholders. All designed; until it ships, the backlog uses the static order in doc 18 §4.
Source: doc 19 §1–§9 (P19 scores computed not asserted, built-in models §3, opportunity score disabled §3.1, ranking policy §5, input sources §6, calibration §8), doc 18 §4 (static order K0, A1, A0, F1, F2, A2, … A3). Pluggable scoring is F10.
-->

---

<!-- pattern: timeline -->
## The PM's week: the factory works overnight, and humans clear one sorted decision queue in the morning

<span class="here">Act 4 · How the PM runs the work &nbsp;|&nbsp; 1 Context › 2 Rules › <b>3 Plan</b> › 4 Work › <b>5 Decisions</b> › 6 Release › <b>7 Visibility</b></span>

| When | The factory | The PM |
|---|---|---|
| **Night** | Runs every ready step up to the next gate, under its own spending cap. Never merges or releases. | Nothing |
| **Morning** | One queue, sorted: urgent production issues, then Acceptance, Spec freeze, Trade-offs, Framing | Clears it in one sitting |
| **Day** | Re-runs what the decisions unblocked | Customer interviews, discovery, framing new intents |
| **Weekly** | A digest: backlog rank changes, capacity per theme, metric trends, proposed process tweaks | Weekly planning: approve tweaks, adjust capacity |

- **Integrations:** state is mirrored to Jira, Linear, or Slack, and a gate opening can post to Slack. Spec freeze and Acceptance stay in the control plane, which shows the full evidence.
- **Control plane (planned):** a local web app with a board of every change, cost bars, and one page per gate. Today gates are decided from the command line.

<span class="small">Why it matters: on the first live feature, **124 of 168 minutes** from intent to Acceptance were spent waiting on a human.</span>

<!--
Say: the PM's job shifts from writing tickets to framing problems, setting acceptance criteria, and owning outcomes. The week is built around that. The factory does the slow agent work in the background; the human's time goes to decisions and to customers. Weekly planning replaces a quarterly ritual because changes are small. A monthly review covers factory health and any autonomy promotions. The wait time is real: gate waits plus two pauses, one of them the budget raise.
Source: doc 11 §1–§2, §5 (PM operating model, PM dashboard), doc 22 §1–§2 (cadence, night budget, gate decisions from tools), doc 07 §1 (board, gate pages, integrations), doc 05 §5 (Slack escalation), work/A1-tenancy/audit.jsonl (created 10:57:25, accepted 13:45:39; gate and blocked intervals sum to 124 min). Cadence is F14; board and gate pages are F1 and F2; adapters are F13.
-->

---

<!-- _class: lead -->
<!-- pattern: section-divider -->

# Act 5 · Beyond code

Non-functional rules, safe release, outcomes, autonomy, and a factory that improves itself

<!--
Say: Act 5, beyond code. This part covers what the factory covers beyond code: non-functional rules, release, outcomes, who decides, autonomy, and self-improvement.
Transition slide only. It adds no new claims.
-->

---

<!-- pattern: table -->
## Privacy, security, accessibility, speed, and recovery get the same treatment as money

<span class="here">Act 5 · Beyond code &nbsp;|&nbsp; <b>1 Context</b> › 2 Rules › 3 Plan › <b>4 Work</b> › 5 Decisions › 6 Release › 7 Visibility</span>

| Label | Extra AI role and reviewer | Automatic check |
|---|---|---|
| **Personal data** | Privacy | Every new column tagged with its data class |
| **Security** | Security | Dependency audit, secret scan, short threat model |
| **User interface** | UX | Colors and fonts only from the pinned **design system**; accessibility rules |
| **Performance** | Performance | Response time vs budget, no more than 10% slower |
| **Data migration** | Architecture | Migration runs forward, back, forward; rollback plan |

- Same pattern, no new steps. The output is **evidence** an auditor could sample for SOC 2 or ISO 27001, not a certificate.

<!--
Say: non-functional requirements usually arrive late. Here a label set at intake pulls in the right reviewer, the right policy, and a code check. A design system is the versioned set of colors, type, and components; each franchisor's brand overlay may change only colors and fonts. Privacy coverage (GDPR, PIPEDA, CCPA, Quebec Law 25) is a hypothesis until legal confirms. This whole slide is designed, not built yet.
Source: doc 12 §9 (table, §9.1 backup and DR, §9.2 control map), P23, P24, doc 06 §4.1 (design systems), company-os/brands/. Backlog F17. Open question Q-I1.
-->

---

<!-- pattern: diagram -->
## Features ship behind a switch, to a few locations first, and roll back on their own

<span class="here">Act 5 · Beyond code &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › 4 Work › 5 Decisions › <b>6 Release</b> › 7 Visibility</span>

```mermaid
flowchart LR
    F["Feature flag<br/>(off by default)"] --> T["Test location"] --> N["A few named<br/>locations"] --> A["All locations"]
    N -- "error rate or speed worse" --> X["Automatic rollback<br/>+ incident"]
```

- **Feature flag:** every feature ships behind a switch with an owner and an expiry date
- **Canary:** it widens step by step; each step is checked automatically
- **Experiments (optional):** the metric and sample size are fixed **before** the build; code, not AI, computes the result
- **Local delivery stack (planned, optional):** a git server, CI, a small cluster with canary rollouts, and monitoring, all on one machine, so deploy and recovery numbers come from real events

<!--
Say: the canary covers the deploy, the flag covers the feature. Experiments randomize by location, never by individual user, which respects tenancy. Old flags automatically create a cleanup change, so they don't pile up. On one laptop the "traffic" is synthetic and labelled as such. The optional local delivery stack (Tier B: Forgejo with CI, k3d, Argo CD and Argo Rollouts, Prometheus) makes real rollouts, restore drills, and production metrics possible; the default Tier A just merges to main on the laptop. Designed, not built.
Source: doc 12 §10.1–§10.3, P25 (flags), P26 (pre-registered experiments), P27 (canary), doc 15 §2–§4, §10 (tiers, components, emulated path, backup and restore). Release control is F18; Tier B is F8.
-->

---

<!-- pattern: card-grid -->
## A feature counts only once its outcome is measured, and incidents become new work

<span class="here">Act 5 · Beyond code &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › 4 Work › <b>5 Decisions</b> › <b>6 Release</b> › 7 Visibility</span>

- **Outcome review:** after a set window, the engine computes metric vs target, guardrails, adoption, defects, and cost
- The PM decides at the **Outcome** gate: keep, iterate, roll back, or cancel
- Job-to-be-done outcomes named in the intent are measured here, closing the loop from customer to code
- **When something breaks:** a human incident commander owns it, and agents only investigate and draft. Turning the flag off or rolling back comes first.
- **Severity sets the response:** wrong money, a possible tenant leak, or an outage freezes releases in that area until it is fixed, and needs a postmortem
- **The postmortem asks which gate should have caught it.** Its actions become new changes, including a new benchmark case for every serious escape.
- **Production metrics** (deploy frequency, time to restore, customer-reported defects) are measured once the planned local delivery stack runs real deploys

<!--
Say: acceptance means "it meets the spec"; outcome means "it helped". A feature only counts toward the north star after its outcome review exists. Incidents use their own small lifecycle: detect, triage, mitigate, resolve, postmortem. Detection comes from failed canary steps, alerts, nightly checks on main, manual reports, and the factory's own self-checks (stuck change, runaway spend, broken audit chain). Agents investigate and draft, but humans approve every action that changes production. The same machinery covers the factory itself, for example a bad factory release is rolled back with one command. Designed, not built.
Source: doc 11 §3.1 (post-release assessment), doc 04 §3 (G5), P27, doc 21 §1–§7 (lifecycle, types, severity, detection, roles, runbooks, P21, P22 freeze, PM1 postmortem gate), doc 13 (O1–O5). Incident management is F12.
-->

---

<!-- pattern: card-grid -->
## The factory knows who decides, and digital twins suggest but never decide

<span class="here">Act 5 · Beyond code &nbsp;|&nbsp; <b>1 Context</b> › 2 Rules › 3 Plan › 4 Work › <b>5 Decisions</b> › 6 Release › 7 Visibility</span>

- An **org chart** in the Company OS says who owns which gate, by area: e.g. the security lead for tenancy specs
- A **digital twin** predicts what one person would decide, from their own past gate decisions only
- The gate brief shows: *"We think Alex's twin would say: accept (confidence 0.55)"*. The human still decides.
- Twins need the person's consent, and the engine refuses any decision made by a twin
- Only twin-vs-human agreement data could ever justify letting a twin decide. That step is not built.

<span class="small">Real example from the first live feature's Acceptance gate. The org chart has 10 people: 1 real (the PM), 9 synthetic.</span>

<!--
Say: this is how the factory learns its humans. A twin gives a decision-maker a fast second opinion grounded in their own history. Modelling an employee is profiling, so consent, transparency, and data limits are policies, and only factory decision records are used: no chat or email. The example quote is the real suggestion the twin made at A1's Acceptance gate; the security owner showed "no history yet".
Source: doc 04 §3.1, P28 (twins advise, never decide), doc 10 §2.2, doc 12 §9.3 (privacy review), company-os/org/ORG.md, work/A1-tenancy/audit.jsonl (twin.suggested, G4, alex-ze-pm accept 0.55). Delegation is F19.
-->

---

<!-- pattern: staircase -->
## Humans step back only where the numbers prove it is safe, never for money

<span class="here">Act 5 · Beyond code &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › 4 Work › <b>5 Decisions</b> › 6 Release › 7 Visibility</span>

| Level | What the human stops doing | Earned when (last 5+ changes in that area) |
|---|---|---|
| **0 Supervised** | Nothing. All gates. | The default |
| **1** | Trade-offs, when the AI roles agree | No escaped defects, 60%+ accepted first time |
| **2** | Framing, when intake is confident | And low rework after 30 days |
| **3** | Spec freeze is sampled, not every time | Over 10+ changes. Never for money, tenancy, or non-functional labels. |

- Acceptance and Outcome are never automatic. One escaped defect drops the area a level.

<!--
Say: autonomy is per area, not global, and it's earned with evidence. An area could be "copy changes" or "docs". The engine only proposes promotions; a human edits the level. Demotion is automatic. This follows GitLab's advice to expand autonomy only when there's evidence the controls work. Designed, not built.
Source: doc 14 §7 (autonomy ladder L0–L3), P5, P23, doc 13 (M2f, M7b, M9). Backlog F9.
-->

---

<!-- pattern: table -->
## Everything is pluggable, and each change pins its versions, so nothing shifts under a running change

<span class="here">Act 5 · Beyond code &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › <b>3 Plan</b> › 4 Work › 5 Decisions › 6 Release › 7 Visibility</span>

| Swappable part | What you change | Example |
|---|---|---|
| **Templates** | The shape of every document: intent, spec, triage, retro | "Specs must now include a rollback plan" is one template edit, a new version |
| **Design systems and brand overlays** | The app's colors, type, and components; per-brand colors and fonts | See the two brands below |
| **Profiles and AI roles** | Cost, depth, and strictness; which roles sit at the table | A bug fix runs light; a money change gets the money reviewer |
| **Company OS packs** | Policy packs (privacy, security, …) and per-role context lists | A new accessibility rule lands as one pack edit |
| **Scoring and hierarchy** | The prioritization model; the names of the levels | RICE to WSJF re-ranks the backlog; Jira names are a label change |
| **Models** | Which AI model each complexity level uses, and the allowlist | Today one model (Opus) everywhere, by choice |

| Same app, two looks | Base design system | A franchisor's brand overlay (synthetic "Sample Brand") |
|---|---|---|
| Primary color · accent | slate #334155 · indigo #4338CA | burgundy #7A1F3D · amber #8A4B00 |
| Font | system font | Source Sans 3 |
| Paid, overdue, void colors | fixed | **cannot change**: overlays may set only color and type tokens |

<!--
Say: the process lives in versioned files, not in the engine. When a change passes Framing, the engine snapshots its profile and pins the exact version of every template and design system it uses, so a later edit never shifts a change mid-flight. Editing a design system is its own UI change, reviewed by the UX role, never folded into a feature. A franchisor's overlay is one file that names the base version it extends; each location inherits its franchisor's overlay at request time. An automatic check fails any overlay that touches a token outside the allowed set, or drops text contrast below the accessibility bar in light or dark mode. A second brand is one more file. Profiles can still name cheaper models per tier; the shipped presets map every tier to Opus. Of these, profiles, templates, and model allowlists are built; the editors, scoring models, and hierarchy config are designed.
Source: doc 06 §1–§5 (templates, versioning, design systems §4.1, template sets), doc 05 §1–§2 (profiles, models.tiers, allowlist, snapshot at G1), doc 08 §1.1 (overlays, accessibility.overlay), demo-app/DESIGN.md@1 (brand tokens, overridable color.brand-* and font.*), company-os/brands/sample-brand.design.md (synthetic, extends demo-app/DESIGN.md@1), doc 12 §4 (policy packs), company-os/context/packs.yaml, doc 19 §2, doc 20 §2, profiles/*.json (allowlist [opus]), AGENTS.md. Editors are F7; brand templates to locations are A7.
-->

---

<!-- pattern: card-grid -->
## The factory improves itself through the factory, and cannot weaken its own judge

<span class="here">Act 5 · Beyond code &nbsp;|&nbsp; 1 Context › <b>2 Rules</b> › 3 Plan › 4 Work › 5 Decisions › <b>6 Release</b> › 7 Visibility</span>

- Only a small **kernel** was built by hand: the engine, the roles, the checks, and the benchmark
- Every improvement after that is a change through the same factory, on the same board as product work
- **Retro:** after each change, the factory proposes tuning (a prompt, a template, a rule) and it must pass the benchmark
- **Build with version N, ship N+1:** the factory always runs from a frozen release, never from the code it is changing
- Changes to the kernel get the strictest profile and stay fully supervised forever

<!--
Say: this is dogfooding with a safety net. If the process can't build its own control plane, it shouldn't be trusted with ServiceMinder features. A change can never weaken the gates that judge it, because those gates run from the pinned previous release. Rollback to the previous release is one command.
Source: doc 18 §1–§3, doc 11 §1 (retro), P18 (kernel changes), doc 14 §9 (benchmark gates tuning). Kernel is K0; first factory change is F1.
-->

---

<!-- _class: lead -->
<!-- pattern: section-divider -->

# Act 6 · Proof and plan

What is measured, what is built today, and how I would start

<!--
Say: Act 6, proof and plan. This part covers what is measured, what is real today, the first live feature, and how I would start.
Transition slide only. It adds no new claims.
-->

---

<!-- pattern: kpi-row -->
## Every decision, AI call, and dollar is recorded, and success is computed from those records

<span class="here">Act 6 · Proof and plan &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Plan › 4 Work › 5 Decisions › 6 Release › <b>7 Visibility</b></span>

**Records:** a tamper-evident **audit trail** (who decided what, under which rule), **telemetry** (time, loops, cost), **traces** (what each AI call saw and produced), and a **cost ledger** by role. None of it is self-reported by an agent.

**North star:** accepted changes per week that, 30 days later, have no revert, no hotfix, and no escaped defect.

| Metric | Prototype target | Kept honest by |
|---|---|---|
| Unplanned human touches per change | ≤ 3 | Escaped defects |
| Escaped defects | ≤ 5% | Human touches |
| Lead time, intent to acceptance (median) | ≤ 8 hours | 30-day rework |
| Cost per accepted change | ≤ $15 (thorough), ≤ $8 (standard) | Escaped defects |

<span class="small">Targets, not results. No lines of code, PR counts, or tool usage. A metrics dashboard in the control plane is planned; today the numbers are read from the records.</span>

<!--
Say: three stores answer three different questions: audit for decisions, telemetry for performance, traces for what an AI call actually did. The audit trail is hash-chained, so edits are detectable. Each metric is paired with a counter-metric so speed can't be bought with quality. The north star counts a feature only after its outcome review exists. We deliberately don't measure lines of code or PR volume, because agents can inflate both for free.
Source: doc 14 §8 (audit, telemetry, traces), engine/budget/ledger.ts, doc 13 §1 (north star), §2 (M1, M7b, M4, M11 with POC targets and counter-metrics), doc 13 rules 1–4, §7 (where metrics are shown), doc 07 (control plane, DESIGN.md). Dashboard is F6; board and gate pages are F1 and F2.
-->

---

<!-- pattern: compare -->
## Today: a tested kernel, a benchmark, a demo app, and six merged features

<span class="here">Act 6 · Proof and plan &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › <b>3 Plan</b> › <b>4 Work</b> › <b>5 Decisions</b> › <b>6 Release</b> › <b>7 Visibility</b></span>

| Built and tested (by hand, not yet through its own gates) | Designed only |
|---|---|
| Engine, policy rules, budget ledger, audit trail | Control plane web app, inbound triggers, night shift |
| 14 AI role prompts, command-line gates, twins (suggest only) | Full council, non-functional checks |
| Checks: tests, tenancy, protected files, secret scan, scope | Flags, canary, experiments, outcome review |
| Benchmark 5/5, negative controls, **198 tests passing** | Incidents, autonomy levels, context broker, scoring, work hierarchy |
| Demo franchise app with tenant isolation and a 12-case royalty oracle | Metrics dashboard, optional local delivery stack |

<span class="small">Spend: about $27 for the design and kernel build session (session reading, not the factory ledger). Factory runs so far: 6 features merged through the factory for $77.51 (ledger); see the next slide.</span>

<!--
Say: be precise about what is real. The kernel is hand-built by design, because a factory needs a first factory, so its rows are test-evidenced, not gate-evidenced. Everything on the right will be built as changes through the factory itself. Also built: per-call context packs, versioned templates and design systems pinned per change, and profiles snapshotted at Framing. The Company OS (about 40 files) is drafted from public pages and not reviewed.
Source: docs/IMPLEMENTATION-STATUS.md §1–§3 (cost ledger: $27.03 session /cost reading), npm run check:factory on 2026-12-07 (198 pass, 0 fail), work/*/state.json (six changes done, $77.51 spentUsd), seats/*.md (14), doc 18 §1 (K0), docs/DEFERRED.md.
-->

---

<!-- pattern: kpi-row -->
## The first live feature is accepted and merged, and every control fired on a real change

<span class="here">Act 6 · Proof and plan &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › <b>3 Plan</b> › <b>4 Work</b> › <b>5 Decisions</b> › <b>6 Release</b> › <b>7 Visibility</b></span>

**Tenant hierarchy and isolation** (thorough profile) · **accepted at Acceptance and merged, 2026-12-06**

| What happened | Real number |
|---|---|
| Total cost, 33 AI calls | **$13.28** (forecast at intake: $6 expected, $10 max) |
| Spec sent back by the readiness check | 88 → **92** (bar: 90) |
| Tests that failed on old code, as required | **18 of 18** |
| Build attempts until all checks passed | **3** |
| Lead time, intent to acceptance | **2 h 48 min** |
| Time of that spent waiting on a human (gates, pauses) | **124 of 168 minutes** |

<span class="small">No outcome review yet: the kernel has no release stage, so the outcome step was switched off for this run. Since then, 5 more features merged through the factory (A8, A0, A9, A10, A2), and the royalty showcase (A3) is in progress.</span>

<!--
Say: these are real ledger and audit numbers; the PM accepted at 13:45 UTC on 2026-12-06 and the change was merged. The cost overran the intake forecast but is inside the plan's $8–15 estimate for this item and under the $15 thorough target. The interesting thing isn't the code: it's that the readiness check, the must-fail tests, the budget pause, and the re-run checks all fired on a real change. Most elapsed time was waiting for a human, which is exactly what a gate queue and the planned UI should reduce. One build loop was lost to a flaky test that hung at database startup, not to the feature's logic; the acceptance note files that as a follow-up, and proposes that the checks re-run a timed-out test and flag it flaky instead of spending a loop.
Source: work/A1-tenancy/state.json (spentUsd 13.28, state done, loops spec 2 / build 2), gates/G4.json (accept, Alex ze PM, flaky-test note), intent-meta.json (learn disabled in K0), audit.jsonl (33 budget.debit, transitions, waiver; created 10:57:25, G4 accept 13:45:39), retro.md, decision-record.md, triage.json (forecast 6/10), spec.json, doc 09 cost estimate (8–15). By role: council $5.14, spec writer $5.06, builder $2.17, reviewer $0.27, twin $0.59, triage $0.05. Backlog A1.
-->

---

<!-- pattern: timeline -->
## A new PM could introduce this in 90 days, starting with one team and low-risk work

<span class="here">Act 6 · Proof and plan &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › 3 Plan › <b>4 Work</b> › <b>5 Decisions</b> › 6 Release › <b>7 Visibility</b></span>

| Days | Focus | Done when |
|---|---|---|
| **1–30 · Listen and baseline** | Map how specs and decisions flow today. Measure rework and spec defects on recent work. Write down the undocumented money and tenancy rules. | A baseline and a first Company OS: glossary, royalty and tenancy rules |
| **31–60 · One team, small changes** | Run 3–5 low-risk changes (copy, internal pages) through the factory, fully supervised. Fix the friction. | Real cost and lead time per change, compared to baseline |
| **61–90 · One real risky area** | One money or tenancy change, with a parity oracle taken from the current system | An outcome review, and a go / no-go on wider use, from the numbers |

<!--
Say: this is adoption by evidence, not a big-bang process change. It starts by listening, because the Company OS has to be written by the people who hold the knowledge. Autonomy stays at fully supervised for the whole 90 days. The plan would adapt to the team's tools; for example, intents could start from Linear issues instead of a new board.
Source: doc 09 (phases), doc 18 §4 (order: small changes before money), doc 14 §7 (start at L0), doc 22 §1 (inbound triggers from Linear, Slack, GitHub), doc 12 §6 (legacy intent recovery).
-->

---

<!-- pattern: paired-rows -->
## The risks are real, and each one has a specific counter

<span class="here">Act 6 · Proof and plan &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › <b>3 Plan</b> › <b>4 Work</b> › <b>5 Decisions</b> › <b>6 Release</b> › <b>7 Visibility</b></span>

| Risk | Counter |
|---|---|
| Too much process for small work | Profiles: the lightweight mode skips planning and most discussion |
| Humans become the bottleneck | One sorted gate queue each morning; autonomy earned per area |
| Costs creep up | Budgets, pauses, and cost per accepted change on the dashboard |
| Company knowledge is wrong or stale | Owner and review date on every document; agents stop on stale context |
| This is a one-laptop prototype | No real customer data; synthetic people and personas are labelled; the plan starts small |

<!--
Say: be honest. The prototype has one real person and nine synthetic ones, no production traffic, and a hand-built kernel. Its first live feature took more time waiting on a human than working, which is a real finding about gate design. The biggest risk at a real company is adoption, which is why the plan starts with one team.
Source: doc 09 risks, doc 18 §5, doc 22 §2 (morning gate queue), doc 10 §3 (hygiene), docs/DEFERRED.md, docs/OPEN-QUESTIONS.md.
-->

---

<!-- pattern: step-flow -->
## What I'd do first: one team, one quarter, one low-risk feature, measured

<span class="here">Act 6 · Proof and plan &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › <b>3 Plan</b> › <b>4 Work</b> › <b>5 Decisions</b> › <b>6 Release</b> › <b>7 Visibility</b></span>

- **Pick one team** and one area with low risk and frequent small changes
- **Write the context first:** the business rules and definitions the team already argues about
- **Run every change through the five gates**, fully supervised, and publish the numbers weekly
- **Bring in money and tenancy** only once the checks have caught real defects in practice
- **Decide on scale from the metrics**, not from a demo

<!--
Say: the ask is small on purpose. One team and one quarter are enough to know whether the factory lowers rework and spec defects without raising escapes. Everything here is reversible, and the records show exactly what happened. If the numbers don't support it, we stop.
Source: doc 09, doc 13 §1–§2, doc 14 §7.
-->

---

<!-- _class: lead -->
<!-- pattern: cover -->

# What it taught me

<span class="todo">PLACEHOLDER. The first live feature is accepted; TO FILL by the author:</span> two sentences on what actually happened.

<span class="small">Not written yet on purpose. No lessons are claimed before the run ends.</span>

**Repo:** `<link TO FILL>` · **Walkthrough:** `<recording TO FILL>`

<!--
Say: the posting asks for a link plus two sentences on what it taught you. These get written after the real A1 run, and later A3, not before. Don't improvise lessons here.
Source: doc 09 (submission package).
-->

---

<!-- _class: lead -->
<!-- pattern: section-divider -->

# Appendix

<!--
Reference material for questions. Internal IDs (policy rules P1–P28, backlog items F and A, metric IDs) appear only from here on.
-->

---

<!-- pattern: appendix-table -->
## Appendix A. Concept map: company context and rules

| Concept | Layer | Depends on | Slide | Doc |
|---|---|---|---|---|
| Company OS (vault, owners, review dates, confidence labels) | 1 Context | (foundation) | 8, 15 | doc 10 §1–§3 |
| Constitution | 1 Context | Company OS | 15, 17 | doc 16 §4 |
| Strategy, non-goals, personas | 1 Context | Company OS | 15 | doc 10 §2 |
| Jobs to be done (job maps, desired outcomes) | 1 Context | Personas | 15, 34 | doc 10 §2.1 |
| Business rules (royalty, tenancy, money) | 1 Context | Company OS | 6, 15 | doc 10 §2, demo-app/legacy |
| Policies and NFR baseline | 1 Context | Company OS | 15, 32 | doc 12 §9 |
| Org chart, gate owners | 1 Context | Company OS | 15, 35 | doc 10 §2.2 |
| Semantic layer (metrics, entities, dimensions) | 1 Context | Company OS | 16 | doc 17 §3 |
| Context packs (least context, deny rules, constitution first, sources) | 1 Context | Company OS, semantic layer, AI roles | 17 | doc 17 §4 |
| Context broker and context graph (planned) | 1 Context | Context packs | 17 | doc 17 §4–§5 |
| Design systems, brand overlays | 1 Context | Company OS | 13, 37 | doc 06 §4.1, doc 08 §1.1 |
| Workflow engine, state machine | 2 Rules | (foundation) | 8, 18 | doc 04 §1–§2 |
| Policy rules | 2 Rules | Engine | 18 | doc 04 §4 |
| Templates (versioned, pinned per change) | 2 Rules | Engine | 18, 37 | doc 06 |
| Labels (money, tenancy, …) | 2 Rules | Intake | 10, 24 | doc 05 §1 |
| Profiles (snapshotted at Framing) | 2 Rules | Engine, labels | 24, 37 | doc 05 |
| Model allowlist and tiers | 2 Rules | Profiles | 24, 37 | doc 05 §1 |
| Budgets, cost ledger, pause, hard ceiling | 2 Rules | Engine, profiles | 28 | doc 05 §1–§3 |
| Kernel (hand-built core) | 2 Rules | (bootstrap) | 38, 41 | doc 18 §1 |

<!--
Check rule: every concept has a main-slide number, and its first slide is not later than any slide that relies on it. Continued on the next three slides. Internal IDs: Company OS doc 10; semantic layer and context broker F5; design systems DESIGN.md@1, demo-app/DESIGN.md@1, overlay company-os/brands/sample-brand.design.md; kernel K0; budgets P4, P14.
-->

---

<!-- pattern: appendix-table -->
## Appendix A (continued). Planning and portfolio

| Concept | Layer | Depends on | Slide | Doc |
|---|---|---|---|---|
| Intent | 3 Plan | Company OS | 8, 26 | doc 06, templates/intent.md |
| Intake (triage: labels, complexity, forecast) | 3 Plan | AI roles, labels | 10, 26, 28 | doc 04 §1 |
| Inbound triggers and adapters (Slack, Jira, Linear, GitHub) | 3 Plan | Intent, intake, gates | 26, 30 | doc 22 §1, doc 03 §6 |
| Work hierarchy (theme, initiative, feature, story, task, bug, spike) | 3 Plan | Intent, spec, work orders | 27 | doc 20 §1–§3 |
| No orphans (traceability up to the theme) | 3 Plan | Work hierarchy | 27 | doc 20 §5, P20 |
| Capacity allocation per theme | 3 Plan | Work hierarchy | 27 | doc 20 §4 |
| Planning and slicing | 3 Plan | Work hierarchy, intake | 27, 28 | doc 04 §1, templates/plan.md |
| Cost forecast | 3 Plan | Intake | 10, 28 | doc 05 §4 |
| Sizing models, appetite | 3 Plan | Intake, profiles | 28 | doc 19 §4 |
| Scoring models (RICE, WSJF, MoSCoW, Kano, …) | 3 Plan | Sizing, Company OS | 29 | doc 19 §1–§3 |
| Ranking policy (hard constraints, pins) | 3 Plan | Scoring models | 29 | doc 19 §5 |
| Operating cadence (night shift, morning queue, weekly planning) | 3 Plan | Gates, ranking | 30 | doc 22 §2 |
| PM operating model | 3 Plan | Gates, cadence | 11, 30 | doc 11 |

<!--
Internal IDs: inbound triggers F13; work hierarchy F11 (TH-1 … TH-F themes); scoring F10 (P19, scores computed not asserted); cadence F14. Until F10 ships, the backlog uses the static order in doc 18 §4.
-->

---

<!-- pattern: appendix-table -->
## Appendix A (continued). Work and decisions

| Concept | Layer | Depends on | Slide | Doc |
|---|---|---|---|---|
| AI roles (seats) | 4 Work | Context packs, templates | 8, 11 | doc 03 |
| Council (discussion) | 4 Work | AI roles, engine | 12 | doc 03 |
| Spec (open spec format, scenarios) | 4 Work | Council | 19 | doc 16 |
| Readiness check | 4 Work | Spec, profiles | 19 | doc 14 |
| Ask, don't guess (clarify, abstain) | 4 Work | Company OS, gates | 19 | doc 16 §3, P11 |
| Tests first (validation contract) | 4 Work | Spec | 19 | doc 14 §1, P16 |
| Work orders | 4 Work | Spec | 20 | doc 12 §3 |
| Sandbox copy (worktree) | 4 Work | Engine | 20 | doc 03 |
| Builder report (handoff), re-verified | 4 Work | Work orders, checks | 20 | doc 14 §3, P17 |
| Checks: tests, tenancy, protected files, secret scan, scope | 4 Work | Engine, tests first | 20 | doc 12, P6 |
| Parity oracle, oracle blindness | 4 Work | Checks, business rules, context packs | 21 | doc 08, P9 |
| Separate reviewer | 4 Work | AI roles | 22 | P8 |
| Non-functional review | 4 Work | Labels, policies, AI roles | 32 | doc 12 §9, P23 |
| Five gates | 5 Decisions | Engine | 8, 10 | doc 04 §3 |
| UNVERIFIED scenarios | 5 Decisions | Tests first, checks | 22 | doc 14 §2, P15 |
| Digital twins | 5 Decisions | Org chart, gate records | 35 | doc 04 §3.1, P28 |
| Autonomy levels | 5 Decisions | Gates, labels, audit trail | 36 | doc 14 §7 |

<!--
Internal IDs: seats are files in seats/*.md; full council is F3; clarify and validation contract tooling is F4; non-functional review is F17; twin delegation is F19; autonomy automation is F9.
-->

---

<!-- pattern: appendix-table -->
## Appendix A (continued). Release, learning, and visibility

| Concept | Layer | Depends on | Slide | Doc |
|---|---|---|---|---|
| Benchmark, negative controls | 6 Learning | Checks | 23 | doc 14 §9 |
| Feature flags | 6 Release | Engine, spec | 33 | doc 12 §10.1, P25 |
| Canary | 6 Release | Flags, NFR baseline | 33 | doc 12 §10.2, P27 |
| Experiments | 6 Release | Flags, metric definitions | 33 | doc 12 §10.3, P26 |
| Local delivery stack, Tier A and planned Tier B | 6 Release | Canary | 33, 34 | doc 15 |
| Outcome review (Outcome gate) | 6 Release | Canary, semantic layer, jobs to be done | 34 | doc 11 §3.1 |
| Incidents (severity, freeze, postmortem) | 6 Release | Canary, audit trail, org chart | 34 | doc 21 |
| Production metrics | 6 Release | Delivery stack, audit trail | 34 | doc 13 (O1–O5) |
| Everything pluggable (versioned, pinned per change) | 2 Rules | Templates, profiles, design systems, policy packs, scoring | 37 | doc 05, doc 06, doc 19, doc 20 |
| Retro | 6 Learning | Benchmark, audit trail | 38 | doc 11 §1 |
| Self-improving factory (build N, ship N+1) | 6 Learning | Kernel, benchmark, engine | 38 | doc 18 §2 |
| Audit trail | 7 Visibility | Engine | 18, 40 | doc 14 §8 |
| Telemetry, traces | 7 Visibility | Engine, AI roles | 40 | doc 14 §8 |
| Metrics, north star | 7 Visibility | Telemetry, outcome review | 40 | doc 13 |
| Control plane UI (planned: board, gate pages, dashboard) | 7 Visibility | Engine, design system | 30, 40 | doc 07 |

<!--
Internal IDs: release control is F18; incident management is F12 (P21, P22, PM1); Tier B delivery is F8; metrics dashboard is F6; control plane board and gate pages are F1 and F2; profile and template editors are F7.
-->

---

<!-- pattern: appendix-table -->
## Appendix B. The 28 policy rules (non-overridable)

| # | Rule | # | Rule |
|---|---|---|---|
| P1 | Agents never move state | P15 | Unexercised = unverified |
| P2 | Money / tenancy force gates, reviewers, checks | P16 | Tests written and failing before build |
| P3 | Loop caps (spec ≤4, build ≤5, review ≤3) | P17 | Handoffs are re-verified |
| P4 | Budget hard ceiling (cap × 1.25) | P18 | Kernel changes: strictest path |
| P5 | Spec freeze, Acceptance never automatic | P19 | Scores are computed, not asserted |
| P6 | Secret found → blocked | P20 | No orphan work items |
| P7 | 20% random audit through Trade-offs | P21 | Human-approved production actions |
| P8 | Author ≠ reviewer | P22 | Freeze during serious incidents |
| P9 | Oracle blindness | P23 | Non-functional labels force checks |
| P10 | Lock what passed | P24 | NFR targets required in the spec |
| P11 | Abstain, don't guess | P25 | Every feature behind a flag |
| P12 | Attempt history, no repeats | P26 | Experiments pre-registered |
| P13 | Code health can't get worse | P27 | Canary release, outcome review |
| P14 | Budget exhaustion = fix the spec | P28 | Twins advise, never decide |

<!--
Full text and effects: doc 04 §4. Built in the kernel today: P1, P3–P6, P8, P28. Partly built: P9 (the builder's read block on the oracle) and P16 (the must-fail-first check). The rest are designed.
Source: doc 04 §4, doc 18 §1, docs/IMPLEMENTATION-STATUS.md.
-->

---

<!-- pattern: diagram -->
## Appendix C. System architecture

```mermaid
flowchart TB
    CP["Control plane web app (designed)<br/>today: command-line gates"]
    EN["Workflow engine (built)<br/>state machine · policy rules · budget · audit · telemetry"]
    PM["PM factory<br/>intake · council · clarify · spec · readiness"]
    BF["Build factory<br/>work orders · builder in a worktree · reviewers"]
    GR["Gate runner (built)<br/>tests · parity · tenancy · scans · handoff re-check"]
    RN["One fresh headless claude -p process per AI call<br/>model, budget, tools, and output schema per role"]
    CTX["Company OS · semantic layer · context packs · open specs · demo app"]
    CP --> EN
    EN --> PM
    EN --> BF
    EN --> GR
    PM -- "approved spec" --> BF
    BF --> GR
    PM --> RN
    BF --> RN
    RN --> CTX
```

<!--
Key choice: the orchestrator is Node code, not an LLM. Each AI call is a fresh headless process with its own model, budget cap, tool allowlist, and JSON schema, which avoids context rot and makes cost per call exact. The control plane talks to the engine over REST and server-sent events (designed).
Source: doc 03 §1–§3 (DesDcsn1, DesDcsn2), doc 07 §2.
-->

---

<!-- pattern: appendix-table -->
## Appendix D. Profiles in detail

| Setting | Fast | Standard | Thorough |
|---|---|---|---|
| Budget cap · at 80% | $3 · trim optional work | $10 · pause | $30 · pause |
| Planning step | off | off | on |
| AI roles discussing · extra rounds | 3 · 0 | 6 · 1 | 7 · 2 |
| Spec readiness bar | 70 | 80 | 90 |
| Retry caps (spec / build / review) | 1 / 2 / 1 | 2 / 3 / 2 | 3 / 5 / 3 |
| Reviewers | by risk | by risk | all |
| Trade-offs gate | skip if agreed | when items are open | always |
| Feature flag | optional | required | required |
| Outcome review window | off | 14 days | 14 days |
| Twin suggestions | on | on | on |
| Model | Opus | Opus | Opus |

<!--
Any field can be overridden per intent. Policy rules always win over profile settings. All profiles are Opus-only today (profiles/*.json allowlist [opus]); doc 05 describes cheaper model tiers as a configurable option, not in use. Template and design-system versions are pinned per change (intent@1, DESIGN.md@1, demo-app/DESIGN.md@1).
Source: doc 05 §2, profiles/*.json.
-->

---

<!-- pattern: appendix-table -->
## Appendix E. Metric definitions

| ID | Metric | Formula (short) | Target |
|---|---|---|---|
| North star | Accepted changes per week within guardrails | accepted, no revert / hotfix / escape after 30 days | trend |
| M1 | Unplanned human touches | revise/reject + answered questions + manual actions, per accepted change | ≤ 3 |
| M2 | Acceptance rate | accepted ÷ (accepted + rejected), pending shown apart | ≥ 70% |
| M4 | Lead time | intent submitted → accepted, p50 / p90 | p50 ≤ 8 h |
| M7b | Escape rate | escaped ÷ (caught + escaped) | ≤ 5% |
| M8 | Spec defect rate | questions raised + spec revisions + spec-caused defects, per change | ≤ 2 |
| M9 | 30-day rework | lines reverted or ≥50% rewritten within 30 days ÷ lines released | ≤ 15% |
| M11 | Cost per accepted change | Σ AI call cost (human time shown apart) | ≤ $15 / $8 |
| O5 | Outcome hit rate | changes meeting their metric at Outcome ÷ changes evaluated | measured with real traffic |

<!--
Full catalog with events and counter-metrics: doc 13 §2. Diagnostic metrics (DiagMtrc1 onward) explain movements and are never targets. Production metrics O1–O5 need delivery Tier B.
Source: doc 13 §1–§2, §3 (production metrics).
-->

---

<!-- pattern: appendix-table -->
## Appendix F. Demo app and backlog

A small franchise-operations app, grown only through the factory: REST API, an in-process Postgres with row-level security, static web pages.

| # | Feature | Labels | Profile | Status |
|---|---|---|---|---|
| A0 | App shell and status page (warm-up) | ui | fast | **done**, $3.39 |
| A1 | Tenant hierarchy and isolation | tenancy, security | thorough | **done**, $13.28 |
| A2 | Jobs and invoices per location | money, tenancy | standard | **done**, $22.18 |
| A3 | **Royalty calculation with legacy parity** (showcase) | money | thorough | in progress |
| A4 | Period close and invoice locking | money, tenancy | standard | designed |
| A5 | Territories and lead routing | tenancy | standard | designed |
| A6 | Network rollups and benchmarking | none | standard | designed |
| A7 | Brand templates pushed to locations | tenancy | fast | designed |
| A8 | Fix the intermittent database startup hang | none | fast | **done**, $4.75 |
| A9 | Location contact details (via /new-intent) | pii, data-migration, tenancy | standard | **done**, $19.98 |
| A10 | Locations page | ui, tenancy, pii | standard | **done**, $13.92 |

**Must-ship: A0–A3 and A8.** Factory changes (control plane, full council, validation tooling, non-functional review, release control) are interleaved with these.

<!--
REST instead of GraphQL is a deliberate simplification. PGlite gives real Postgres RLS without Docker. Triage added the security label to A1 on its own. The combined order is in doc 18 §4 (K0, A1, A0, F1, F2, A2, F3, F4, F17, A3, F18, then stretch).
Source: doc 08 §3, doc 18 §4, backlog/A0-app-shell.md, work/*/state.json (A2 ran as A2-jobs-invoices-r2; the first A2 change was rejected at G1 for $0.19).
-->

---

<!-- pattern: appendix-table -->
## Appendix G. Also designed, not covered in the main deck

| Area | One line |
|---|---|
| **Legacy intent recovery** | For a rewrite: a recovery role reads the old system and writes down the rules it really implements, quirks included, reviewed before the discussion starts |
| **Backups and disaster recovery** | Recovery targets, a restore runbook, and monthly restore drills (with the local delivery stack) |
| **Live context** | Context tools for live health, recent incidents, production metrics, and dependency maps, each with an "as of" time |
| **Curated capabilities** | A small catalog of tools each role may use, each with a negative-control test |
| **Traceability matrix and compliance map** | Intent → requirement → scenario → work order → test → deploy, and which records an auditor could sample for SOC 2 or ISO 27001 |
| **Trace scorers and quality diagnostics** | AI judges that score sampled traces, plus manufacturing-style yields (defects per million scenarios) |
| **Timeouts and gate SLAs** | A slow gate is highlighted and pinged again, never auto-approved |

<!--
All design only. They ship through the factory when retro evidence asks for them. Scoring, work hierarchy, inbound triggers, cadence, the local delivery stack, and the Company OS, semantic, and context layers moved to the main deck (slides 15–17, 26–30, 33).
Source: doc 12 §6 (legacy recovery), §7 (traceability), §9.1 (backup and DR), §9.2 (control map), doc 22 §3–§6 (live context F15, capability catalog F16, Six Sigma diagnostics), doc 13 §6 (trace scorers), doc 04 §5 (SLAs), doc 15 §10. Deferred items and triggers: docs/DEFERRED.md.
-->

---

<!-- pattern: appendix-table -->
## Appendix H. Glossary in plain words

| Term | Meaning |
|---|---|
| **Intent** | One page: the problem, who has it, the evidence, what's out of scope |
| **AI role (seat)** | One specialised AI with its own instructions, tools, and cost cap |
| **Gate** | A point where a named human decides, recorded with their name |
| **Spec freeze** | The moment spec and tests are approved and locked |
| **Parity oracle** | Stored answers from the old system that the new code must match |
| **Oracle blindness** | The builder can't read those answers, only learn which case failed |
| **Profile** | A preset for cost, depth, and strictness, chosen per change |
| **Company OS** | The company's shared written knowledge, in plain files with owners |
| **Semantic layer** | One definition per business number, with a stable ID everyone points at |
| **Context pack** | The few files one AI role may read at one step, with every source recorded |
| **Appetite** | How much a problem is worth, set by the PM; the scope is cut to fit it |
| **Theme** | A strategic goal with a share of capacity; changes trace up to one |
| **Brand overlay** | One franchisor's colors and fonts, layered on the app's design system |
| **Digital twin** | A prediction of one person's gate decision, shown as a suggestion |
| **Canary** | Releasing to a few locations first and widening step by step |

<!--
Full glossary with domain, factory, and metric terms: docs/GLOSSARY.md.
-->

---

<!-- pattern: card-grid -->
## Appendix I. Sources

- **ServiceMinder (public):** getserviceminder.com (home, about, platform overview, pricing, integrations), the PM and Senior SWE (TypeScript) job posts, and the blog posts "10 Questions to Evaluate Your Operations Software for 2027", "8 things franchise leaders need to know about AI", and "6 Pitfalls of Building a Custom Tech Tool"
- **Ideas borrowed:** OpenSpec, BMAD Method, cbeeswax/software-factory, NTT DATA AIVista, Opsera, Factory.ai, prompt2bot, Warp, GitLab, specdriven.ai, Böckeler (martinfowler.com), DataHub
- **This repo:** every number in the deck comes from `work/A1-tenancy/` (state, audit, ledger), `bench/`, `npm run check:factory`, or docs/IMPLEMENTATION-STATUS.md. Anything else is labelled a forecast or a target.

<!--
What we took from each source, and what we left out: doc 01 §2. Public facts about ServiceMinder: company-os/PRODUCT.md. This is a proposal; it doesn't use ServiceMinder logos or imply endorsement.
Source: doc 01 §1–§2.
-->
