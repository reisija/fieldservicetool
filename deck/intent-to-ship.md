---
# NOTE: v2 pitch deck, Markdown only for review. deck/intent-to-ship.pptx is pending regeneration from this file; the previous version (v1) is in deck/archive/.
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

# Intent-to-Ship

### How a product manager could run feature development with AI agents, with humans deciding at the points that matter

A proposal and working prototype, written for ServiceMinder

<span class="small">Not affiliated with or endorsed by ServiceMinder. Public sources only. Everything runs on one laptop.</span>

<!--
Say: this is a proposal from a PM candidate, plus a working prototype of its core. It is not a ServiceMinder project and doesn't speak for the company. The deck goes from simple to complex: the problem, the idea, why you can trust it, what it covers beyond code, and finally what is real today and how I'd start.
Note for reviewers: deck/intent-to-ship.pptx is pending regeneration from this Markdown; the previous deck is in deck/archive/.
Source: README, docs/00-factory-design-spec.md.
-->

---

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

## The factory has six layers, and each one rests on the one below it

```mermaid
flowchart BT
    L1["1 · Company context<br/>strategy, customers, business rules, metric definitions, people"]
    L2["2 · Rules and state<br/>engine, policy rules, profiles, budgets, templates"]
    L3["3 · Work<br/>AI roles, discussion, spec, tests, build, checks, review"]
    L4["4 · Human decisions<br/>five gates, questions from agents, gate owners, digital twins, autonomy"]
    L5["5 · Release and learning<br/>flags, canary, experiments, outcome review, incidents, retro"]
    L6["6 · Visibility<br/>audit trail, telemetry, cost ledger, metrics, control plane"]
    L1 --> L2 --> L3 --> L4 --> L5 --> L6
```

<!--
Say: this is the map for the rest of the deck. Read it bottom up. The AI work in layer 3 is only as good as the company context under it and the rules that constrain it. Human decisions sit on top of the work, release and learning on top of decisions, and visibility on top of everything. Each slide from here on shows a small "you are here" strip with this map.
Source: doc 00, doc 03 §1, doc 17 §2 (foundation → semantic → context).
-->

---

## Every change follows the same path, with five named human decisions

<span class="here">Act 2 · The idea &nbsp;|&nbsp; 1 Context › 2 Rules › <b>3 Work</b> › <b>4 Decisions</b> › <b>5 Release</b> › 6 Visibility</span>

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

## Everyone has one clear job, and the process itself is run by code

<span class="here">Act 2 · The idea &nbsp;|&nbsp; 1 Context › 2 Rules › <b>3 Work</b> › <b>4 Decisions</b> › 5 Release › 6 Visibility</span>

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

## Several AI roles debate each change; only real disagreements reach a human

<span class="here">Act 2 · The idea &nbsp;|&nbsp; 1 Context › 2 Rules › <b>3 Work</b> › <b>4 Decisions</b> › 5 Release › 6 Visibility</span>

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

## A small example: a status page, from a one-page intent to tested code

<span class="here">Act 2 · The idea &nbsp;|&nbsp; 1 Context › 2 Rules › <b>3 Work</b> › <b>4 Decisions</b> › 5 Release › 6 Visibility</span>

| Step | What happens |
|---|---|
| **Intent** | "The demo app has no page a person can open. Add one styled home page with a live status badge." |
| **Intake** | Labelled `ui`, low risk, run in the lightweight mode with a **$3 cap** |
| **Framing → Spec freeze** | Three AI roles agree a spec: page works at phone width, badge matches the health check, colors only from the app's **design system** (its approved colors and fonts) |
| **Build → Acceptance** | The builder writes the page; checks run; the PM ticks each scenario against evidence |

<span class="small">**Forecast, not a result:** $1–3. This change hasn't run yet; it is queued after the first live feature.</span>

<!--
Say: this is the simplest possible change, chosen to show the loop end to end. The PM writes one page; the factory turns it into a spec with testable scenarios, then into code, and the PM checks the evidence. The cost is a forecast only. When it runs, the real number comes from the ledger and replaces the forecast here.
Source: backlog/A0-app-shell.md (intent, fast profile, $3 cap, forecast $1–3), doc 18 §4 row 1a. Backlog ID A0.
-->

---

## A rule engine, not an AI, owns the workflow, so no agent can skip a step

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › <b>2 Rules</b> › 3 Work › 4 Decisions › 5 Release › 6 Visibility</span>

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

## What "correct" means is written, tested, and frozen before any code exists

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › 2 Rules › <b>3 Work</b> › <b>4 Decisions</b> › 5 Release › 6 Visibility</span>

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

## The builder works in a sandbox, and the engine re-runs every check itself

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › 2 Rules › <b>3 Work</b> › 4 Decisions › 5 Release › 6 Visibility</span>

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

## The builder never sees the answers, so it cannot fake the royalty math

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › 2 Rules › <b>3 Work</b> › 4 Decisions › 5 Release › 6 Visibility</span>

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

## A different AI reviews the work, and a human accepts it against evidence

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › 2 Rules › <b>3 Work</b> › <b>4 Decisions</b> › 5 Release › 6 Visibility</span>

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

## The factory itself is tested: it must catch five planted defects

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › <b>2 Rules</b> › <b>3 Work</b> › 4 Decisions › 5 Release › 6 Visibility</span>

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

## Every change has a budget, and spending pauses for a human at a threshold

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › <b>2 Rules</b> › 3 Work › <b>4 Decisions</b> › 5 Release › 6 Visibility</span>

- At intake, the factory **forecasts** the cost; the PM sees it at Framing
- Every AI call is charged to the change's ledger, by role
- At 80% of the budget the change **pauses** for a human (or, in the lightweight mode, trims optional work)
- There is a hard ceiling no one can pass silently
- Running out of budget is a signal: **simplify the spec**, don't just retry. Raising it needs a written reason.

<span class="small">Real example: the first live feature paused at 80% of its $10 cap; the PM raised it to $20 with a written reason, recorded in the audit trail.</span>

<!--
Say: cost is a first-class number, not a surprise at the end of the month. The ledger records every call's cost, role, and model. Budget exhaustion usually means the spec is unclear or the code too complex, so the default response is to fix that. The raise on the first live feature is in the audit trail as a waiver with the reason "spec missed readiness 88/90; one more spec loop plus build and review need headroom".
Source: doc 05 §1–§3 (budget, threshold, degrade ladder), P4 (hard ceiling ×1.25), P14 (budget exhaustion is a signal), work/A1-tenancy/audit.jsonl (waiver, budget-raise $10 → $20, ceiling $25).
-->

---

## Rigor matches risk: labels like money or tenancy turn on stricter rules

<span class="here">Act 3 · Why you can trust it &nbsp;|&nbsp; 1 Context › <b>2 Rules</b> › 3 Work › <b>4 Decisions</b> › 5 Release › 6 Visibility</span>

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

## The factory knows the company: one shared source of strategy, customers, and rules

<span class="here">Act 4 · Beyond code &nbsp;|&nbsp; <b>1 Context</b> › 2 Rules › 3 Work › 4 Decisions › 5 Release › 6 Visibility</span>

- **Company OS:** a folder of plain documents in git, each with an owner, a source, and a review date
- **Strategy and customers:** vision, non-goals, 5 personas, and **jobs to be done** (what each persona is trying to get done, and the outcomes they want)
- **Business rules and policies:** royalty math, tenancy, privacy, security, accessibility, performance
- **Metric definitions:** one definition per number ("royalty base", "conversion"), so specs, reports, and experiments agree
- Each AI role gets a small **context pack**: only the documents it needs, and it stops if a critical one is stale

<span class="small">Seeded from public pages only. Personas and job maps are labelled hypotheses, never evidence.</span>

<!--
Say: AI output is only as good as the context it gets, which matches ServiceMinder's own line, "AI is only as good as the data underneath it". The Company OS is the company's written memory. The semantic layer gives each metric one calculation. Context packs keep each role's input small and current. Today packs are a static list; a context broker that serves them with freshness and provenance is designed.
Source: doc 10 §1–§4, doc 10 §2.1 (job maps), doc 17 §2–§4 (semantic layer, context broker F5), company-os/context/packs.yaml, doc 01 §1 (pain point 8).
-->

---

## Privacy, security, accessibility, speed, and recovery get the same treatment as money

<span class="here">Act 4 · Beyond code &nbsp;|&nbsp; <b>1 Context</b> › 2 Rules › <b>3 Work</b> › 4 Decisions › 5 Release › 6 Visibility</span>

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

## Features ship behind a switch, to a few locations first, and roll back on their own

<span class="here">Act 4 · Beyond code &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Work › 4 Decisions › <b>5 Release</b> › 6 Visibility</span>

```mermaid
flowchart LR
    F["Feature flag<br/>(off by default)"] --> T["Test location"] --> N["A few named<br/>locations"] --> A["All locations"]
    N -- "error rate or speed worse" --> X["Automatic rollback<br/>+ incident"]
```

- **Feature flag:** every feature ships behind a switch with an owner and an expiry date
- **Canary:** it widens step by step; each step is checked automatically
- **Experiments (optional):** the metric and sample size are fixed **before** the build; code, not AI, computes the result

<!--
Say: the canary covers the deploy, the flag covers the feature. Experiments randomize by location, never by individual user, which respects tenancy. Old flags automatically create a cleanup change, so they don't pile up. On one laptop the "traffic" is synthetic and labelled as such. An optional local cluster setup (Tier B) makes real rollouts and production metrics possible. Designed, not built.
Source: doc 12 §10.1–§10.3, P25 (flags), P26 (pre-registered experiments), P27 (canary), doc 15 (Tier B). Backlog F18.
-->

---

## A feature counts only once its outcome is measured, and incidents become new work

<span class="here">Act 4 · Beyond code &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Work › <b>4 Decisions</b> › <b>5 Release</b> › 6 Visibility</span>

- **Outcome review:** after a set window, the engine computes metric vs target, guardrails, adoption, defects, and cost
- The PM decides at the **Outcome** gate: keep, iterate, roll back, or cancel
- Job-to-be-done outcomes named in the intent are measured here, closing the loop from customer to code
- **When something breaks:** a human incident commander owns it, rollback comes first, and the postmortem's actions become new changes
- **Production metrics** (deploy frequency, time to restore, customer-reported defects) are measured once the optional local cluster setup runs real deploys

<!--
Say: acceptance means "it meets the spec"; outcome means "it helped". A feature only counts toward the north star after its outcome review exists. Incidents use their own small lifecycle: detect, mitigate, resolve, postmortem. Agents investigate and draft, but humans approve every action that changes production. Designed, not built.
Source: doc 11 §3.1 (post-release assessment), doc 04 §3 (G5), P27, doc 21 §1–§2 (incidents, P21, P22), doc 13 (O1–O5).
-->

---

## The factory knows who decides, and digital twins suggest but never decide

<span class="here">Act 4 · Beyond code &nbsp;|&nbsp; <b>1 Context</b> › 2 Rules › 3 Work › <b>4 Decisions</b> › 5 Release › 6 Visibility</span>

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

## Humans step back only where the numbers prove it is safe, never for money

<span class="here">Act 4 · Beyond code &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Work › <b>4 Decisions</b> › 5 Release › 6 Visibility</span>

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

## The factory improves itself through the factory, and cannot weaken its own judge

<span class="here">Act 4 · Beyond code &nbsp;|&nbsp; 1 Context › <b>2 Rules</b> › 3 Work › 4 Decisions › <b>5 Release</b> › 6 Visibility</span>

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

## Every decision, AI call, and dollar is recorded, so the process can be audited

<span class="here">Act 5 · Proof and plan &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Work › 4 Decisions › 5 Release › <b>6 Visibility</b></span>

| Record | Answers |
|---|---|
| **Audit trail** (tamper-evident) | Who decided what, when, under which rule? |
| **Telemetry** | How is the factory performing: time, loops, cost? |
| **Traces** | What exactly did each AI call see and produce? |
| **Cost ledger** | What did each change cost, by role? |

- **Control plane (designed):** a local web app with a board of every change, gate pages, and cost bars. Today the same is done from the command line.

<!--
Say: three stores answer three different questions, and none of them is self-reported by an agent. These records are what make the metrics on the next slide computable. The control plane UI is the first planned factory change; until then, gates are decided at the command line, which is how the first live feature ran.
Source: doc 14 §8 (audit, telemetry, traces), doc 07 (control plane), engine/budget/ledger.ts, DESIGN.md (control plane design system). Board is F1, gate pages F2.
-->

---

## Success means changes that still hold after 30 days, not more code

<span class="here">Act 5 · Proof and plan &nbsp;|&nbsp; 1 Context › 2 Rules › 3 Work › 4 Decisions › 5 Release › <b>6 Visibility</b></span>

**North star:** accepted changes per week that, 30 days later, have no revert, no hotfix, and no escaped defect.

| Metric | Prototype target | Kept honest by |
|---|---|---|
| Unplanned human touches per change | ≤ 3 | Escaped defects |
| Escaped defects | ≤ 5% | Human touches |
| Lead time, intent to acceptance (median) | ≤ 8 hours | 30-day rework |
| Cost per accepted change | ≤ $15 (thorough), ≤ $8 (standard) | Escaped defects |

<span class="small">Targets, not results. Every metric is computed from the records, never self-reported. No lines of code, PR counts, or tool usage.</span>

<!--
Say: each metric is paired with a counter-metric so speed can't be bought with quality. The north star counts a feature only after its outcome review exists. We deliberately don't measure lines of code or PR volume, because agents can inflate both for free.
Source: doc 13 §1 (north star), §2 (M1, M7b, M4, M11 with POC targets and counter-metrics), doc 13 rules 1–4.
-->

---

## Today: a tested kernel, a benchmark, a demo app, and one live feature

<span class="here">Act 5 · Proof and plan &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › <b>3 Work</b> › <b>4 Decisions</b> › <b>5 Release</b> › <b>6 Visibility</b></span>

| Built and tested (by hand, not yet through its own gates) | Designed only |
|---|---|
| Engine, policy rules, budget ledger, audit trail | Control plane web app |
| 14 AI role prompts, command-line gates, twins (suggest only) | Full council, non-functional checks |
| Checks: tests, tenancy, protected files, secret scan, scope | Flags, canary, experiments, outcome review |
| Benchmark 5/5, negative controls, **172 tests passing** | Incidents, autonomy levels, context broker |
| Demo franchise app with tenant isolation and a 12-case royalty oracle | Metrics dashboard, optional local cluster |

<span class="small">Spend: about $27 for the design and kernel build session (session reading, not the factory ledger). Factory runs so far: see the next slide.</span>

<!--
Say: be precise about what is real. The kernel is hand-built by design, because a factory needs a first factory, so its rows are test-evidenced, not gate-evidenced. Everything on the right will be built as changes through the factory itself. The Company OS (38 documents) is drafted from public pages and not reviewed.
Source: docs/IMPLEMENTATION-STATUS.md §1–§3 (cost ledger: $27.03 session /cost reading), npm run check:factory on 2026-12-06 (172 pass, 0 fail), seats/*.md (14), doc 18 §1 (K0), docs/DEFERRED.md.
-->

---

## The first live feature is running now, and the controls are already working

<span class="here">Act 5 · Proof and plan &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › <b>3 Work</b> › <b>4 Decisions</b> › <b>5 Release</b> › <b>6 Visibility</b></span>

**Tenant hierarchy and isolation** (thorough profile) · **in progress, waiting at Acceptance**

| What happened | Real number |
|---|---|
| Spent so far, 33 AI calls | **$13.28** (forecast at intake: $6 expected, $10 max) |
| Spec sent back by the readiness check | 88 → **92** (bar: 90) |
| Tests that failed on old code, as required | **18 of 18** |
| Build attempts until all checks passed | **3** |
| Time waiting on a human, up to Acceptance (gates, budget pauses) | **108 of 152 minutes** |

<span class="todo">TO FILL after Acceptance: final decision, final cost, total loops, lead time.</span>

<!--
Say: these are real ledger and audit numbers, as of 2026-12-06 13:30 UTC. The cost overran the intake forecast but is inside the plan's $8–15 estimate for this item and under the $15 thorough target. The interesting thing isn't the code: it's that the readiness check, the must-fail tests, the budget pause, and the re-run checks all fired on a real change. Most elapsed time was waiting for a human, which is exactly what a gate queue and the planned UI should reduce.
Source: work/A1-tenancy/state.json (spentUsd 13.28, state G4_acceptance, loops spec 2 / build 2), audit.jsonl (33 budget.debit, transitions, waiver), triage.json (forecast 6/10), spec.json, doc 09 cost estimate (8–15). By role: council $5.14, spec writer $5.06, builder $2.17, reviewer $0.27, twin $0.59, triage $0.05. Backlog A1.
-->

---

## A new PM could introduce this in 90 days, starting with one team and low-risk work

<span class="here">Act 5 · Proof and plan &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › <b>3 Work</b> › <b>4 Decisions</b> › 5 Release › <b>6 Visibility</b></span>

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

## The risks are real, and each one has a specific counter

<span class="here">Act 5 · Proof and plan &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › <b>3 Work</b> › <b>4 Decisions</b> › <b>5 Release</b> › <b>6 Visibility</b></span>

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

## What I'd do first: one team, one quarter, one low-risk feature, measured

<span class="here">Act 5 · Proof and plan &nbsp;|&nbsp; <b>1 Context</b> › <b>2 Rules</b> › <b>3 Work</b> › <b>4 Decisions</b> › <b>5 Release</b> › <b>6 Visibility</b></span>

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

# What it taught me

<span class="todo">PLACEHOLDER. TO FILL after the first live feature reaches Acceptance:</span> two sentences on what actually happened.

<span class="small">Not written yet on purpose. No lessons are claimed before the run ends.</span>

**Repo:** `<link TO FILL>` · **Walkthrough:** `<recording TO FILL>`

<!--
Say: the posting asks for a link plus two sentences on what it taught you. These get written after the real A1 run, and later A3, not before. Don't improvise lessons here.
Source: doc 09 (submission package).
-->

---

<!-- _class: lead -->

# Appendix

<!--
Reference material for questions. Internal IDs (policy rules P1–P28, backlog items F and A, metric IDs) appear only from here on.
-->

---

## Appendix A. Concept map: every concept, its layer, and where it is introduced

| Concept | Layer | Depends on | Slide | Doc |
|---|---|---|---|---|
| Company OS | 1 Context | (foundation) | 6, 20 | doc 10 |
| Strategy, non-goals | 1 Context | Company OS | 20 | doc 10 §2 |
| Personas | 1 Context | Company OS | 20 | doc 10 §2 |
| Jobs to be done (job maps, desired outcomes) | 1 Context | Personas, metric definitions | 20 | doc 10 §2.1 |
| Business rules (royalty, tenancy) | 1 Context | Company OS | 5, 13 | doc 10 §2, demo-app/legacy |
| Policies and NFR baseline | 1 Context | Company OS | 20, 21 | doc 12 §9 |
| Metric definitions (semantic layer) | 1 Context | Company OS | 20 | doc 17 §3 |
| Context packs (and context broker) | 1 Context | Company OS, AI roles | 20 | doc 17 §4 |
| Design systems, brand overlays | 1 Context | Templates, Company OS | 11, 21 | doc 06 §4.1 |
| Org chart, gate owners | 1 Context | Company OS, gates | 24 | doc 10 §2.2 |
| Workflow engine, state machine | 2 Rules | (foundation) | 6, 12 | doc 04 §1–§2 |
| Policy rules | 2 Rules | Engine | 12 | doc 04 §4 |
| Templates | 2 Rules | Engine | 12 | doc 06 |
| Labels (money, tenancy, …) | 2 Rules | Intake | 8, 19 | doc 05 §1 |
| Profiles | 2 Rules | Engine, labels | 19 | doc 05 |
| Budgets, cost forecast, cost ledger | 2 Rules | Engine, profiles | 18 | doc 05 §3–§4 |
| Kernel (hand-built core) | 2 Rules | (bootstrap) | 26, 29 | doc 18 §1 |

<!--
Check rule: every concept has a slide number, and its slide is not later than any slide that relies on it. Continued on the next slide. Internal IDs: Company OS doc 10; semantic layer and context broker F5; design systems DESIGN.md@1, demo-app/DESIGN.md@1; kernel K0.
-->

---

## Appendix A (continued). Work and decisions

| Concept | Layer | Depends on | Slide | Doc |
|---|---|---|---|---|
| Intent | 3 Work | Templates, Company OS | 6 | doc 06, templates/intent.md |
| Intake (triage) | 3 Work | AI roles, labels | 8 | doc 04 §1 |
| AI roles (seats) | 3 Work | Context packs, templates | 6, 9 | doc 03 |
| Council (discussion) | 3 Work | AI roles, engine | 10 | doc 03 |
| Spec (open spec format, scenarios) | 3 Work | Council, templates | 13 | doc 16 |
| Readiness check | 3 Work | Spec, profiles | 13 | doc 14 |
| Ask, don't guess (clarify, abstain) | 3 Work | Company OS, gates | 13 | doc 16 §3, P11 |
| Tests first (validation contract) | 3 Work | Spec | 13 | doc 14 §1, P16 |
| Work orders | 3 Work | Spec | 14 | doc 12 §3 |
| Sandbox copy (worktree) | 3 Work | Engine | 14 | doc 03 |
| Builder report (handoff), re-verified | 3 Work | Work orders, checks | 14 | doc 14 §3, P17 |
| Checks (gate runner): tests, tenancy, protected files, secret scan, scope | 3 Work | Engine, tests first | 14 | doc 12, P6 |
| Parity oracle, oracle blindness | 3 Work | Checks, business rules | 15 | doc 08, P9 |
| Separate reviewer | 3 Work | AI roles | 16 | P8 |
| Non-functional review | 3 Work | Labels, policies, AI roles | 21 | doc 12 §9, P23 |
| Five gates | 4 Decisions | Engine | 6, 8 | doc 04 §3 |
| UNVERIFIED scenarios | 4 Decisions | Tests first, checks | 16 | doc 14 §2, P15 |
| Digital twins | 4 Decisions | Org chart, gate records | 24 | doc 04 §3.1, P28 |
| Autonomy levels | 4 Decisions | Metrics, labels | 25 | doc 14 §7 |

<!--
Internal IDs: seats are files in seats/*.md; full council is F3; clarify and validation contract tooling is F4; non-functional review is F17; twin delegation is F19; autonomy automation is F9.
-->

---

## Appendix A (continued). Release, learning, and visibility

| Concept | Layer | Depends on | Slide | Doc |
|---|---|---|---|---|
| Benchmark, negative controls | 5 Learning | Checks | 17 | doc 14 §9 |
| Feature flags | 5 Release | Engine, spec | 22 | doc 12 §10.1, P25 |
| Canary | 5 Release | Flags, NFR baseline | 22 | doc 12 §10.2, P27 |
| Experiments | 5 Release | Flags, metric definitions | 22 | doc 12 §10.3, P26 |
| Delivery tiers (laptop, optional local cluster) | 5 Release | (none) | 23 | doc 15 |
| Outcome review (Outcome gate) | 5 Release | Canary, metric definitions, jobs to be done | 23 | doc 11 §3.1 |
| Incidents | 5 Release | Canary, audit trail, org chart | 23 | doc 21 |
| Production metrics | 5 Release | Telemetry, delivery tiers | 23 | doc 13 (O1–O5) |
| Retro | 5 Learning | Benchmark, audit trail | 26 | doc 11 §1 |
| Self-improving factory (build N, ship N+1) | 5 Learning | Kernel, benchmark, engine | 26 | doc 18 §2 |
| Audit trail | 6 Visibility | Engine | 12, 27 | doc 14 §8 |
| Telemetry, traces | 6 Visibility | Engine, AI roles | 27 | doc 14 §8 |
| Metrics, north star | 6 Visibility | Telemetry, outcome review | 28 | doc 13 |
| Control plane UI | 6 Visibility | Engine, design system | 27 | doc 07 |

<!--
Internal IDs: release control is F18; incident management is F12; Tier B delivery is F8; metrics dashboard is F6; control plane board and gate pages are F1 and F2.
-->

---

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

## Appendix F. Demo app and backlog

A small franchise-operations app, grown only through the factory: REST API, an in-process Postgres with row-level security, static web pages.

| # | Feature | Labels | Profile | Status |
|---|---|---|---|---|
| A0 | App shell and status page (warm-up) | ui | fast | queued after A1, forecast $1–3 |
| A1 | Tenant hierarchy and isolation | tenancy, security | thorough | **in progress** (at Acceptance) |
| A2 | Jobs and invoices per location | money, tenancy | standard | designed |
| A3 | **Royalty calculation with legacy parity** (showcase) | money | thorough | designed |
| A4 | Period close and invoice locking | money, tenancy | standard | designed |
| A5 | Territories and lead routing | tenancy | standard | designed |
| A6 | Network rollups and benchmarking | none | standard | designed |
| A7 | Brand templates pushed to locations | tenancy | fast | designed |

**Must-ship: A0–A3.** Factory changes (control plane, full council, validation tooling, non-functional review, release control) are interleaved with these.

<!--
REST instead of GraphQL is a deliberate simplification. PGlite gives real Postgres RLS without Docker. Triage added the security label to A1 on its own. The combined order is in doc 18 §4 (K0, A1, A0, F1, F2, A2, F3, F4, F17, A3, F18, then stretch).
Source: doc 08 §3, doc 18 §4, backlog/A0-app-shell.md.
-->

---

## Appendix G. Also designed, not covered in the main deck

| Area | One line |
|---|---|
| **Scoring and prioritization** | Pluggable models (RICE, WSJF, Kano, …). AI proposes inputs with evidence; code computes the score. |
| **Work hierarchy** | Theme → epic → feature → story → task, plus bugs. No orphans. |
| **Inbound triggers** | Work can start from Slack, Linear, or GitHub as a draft. Nothing skips Framing. |
| **Night shift and morning gate queue** | The factory works overnight up to the next gate; humans clear one sorted queue in the morning. |
| **Backups and disaster recovery** | Recovery targets, a restore runbook, and monthly restore drills (with the local cluster) |
| **Local delivery stack (Tier B)** | Optional local git server, CI, cluster, and monitoring, so deploy and recovery metrics are real |

<!--
All design only. They ship through the factory when retro evidence asks for them.
Source: doc 19 (F10), doc 20 (F11), doc 22 §1–§2 (F13–F16), doc 12 §9.1, doc 15 (F8). Deferred items and triggers: docs/DEFERRED.md.
-->

---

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
| **Digital twin** | A prediction of one person's gate decision, shown as a suggestion |
| **Canary** | Releasing to a few locations first and widening step by step |

<!--
Full glossary with domain, factory, and metric terms: docs/GLOSSARY.md.
-->

---

## Appendix I. Sources

- **ServiceMinder (public):** getserviceminder.com (home, about, platform overview, pricing, integrations), the PM and Senior SWE (TypeScript) job posts, and the blog posts "10 Questions to Evaluate Your Operations Software for 2027", "8 things franchise leaders need to know about AI", and "6 Pitfalls of Building a Custom Tech Tool"
- **Ideas borrowed:** OpenSpec, BMAD Method, cbeeswax/software-factory, NTT DATA AIVista, Opsera, Factory.ai, prompt2bot, Warp, GitLab, specdriven.ai, Böckeler (martinfowler.com), DataHub
- **This repo:** every number in the deck comes from `work/A1-tenancy/` (state, audit, ledger), `bench/`, `npm run check:factory`, or docs/IMPLEMENTATION-STATUS.md. Anything else is labelled a forecast or a target.

<!--
What we took from each source, and what we left out: doc 01 §2. Public facts about ServiceMinder: company-os/PRODUCT.md. This is a proposal; it doesn't use ServiceMinder logos or imply endorsement.
Source: doc 01 §1–§2.
-->
