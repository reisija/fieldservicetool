# Glossary

Terms used across the Intent-to-Ship docs. Domain terms (ServiceMinder / franchising) and factory terms are separated.

## Franchise and ServiceMinder domain

| Term | Definition |
|---|---|
| **Portfolio** | A holding entity that owns several franchise brands. The top of the three-tier hierarchy. |
| **Franchisor (brand)** | The company that owns a brand and licenses it to franchisees. It sets standards and collects royalties. |
| **Franchisee (location, unit)** | An independently owned business operating a brand in a territory |
| **Multi-unit owner** | A franchisee owning several locations |
| **Three-tier hierarchy** | Portfolio → franchisor → franchisee, with permissions flowing down and data isolated sideways |
| **Territory** | A contracted exclusivity right to serve a defined area, modelled as postal-code sets linked to a contract. It is not a redrawable sales region. |
| **Lead routing** | Assigning an incoming lead to the franchisee that owns the territory, for example by postal code |
| **Royalty** | A fee the franchisee pays the franchisor, typically a percentage of the royalty base per period |
| **Royalty base** | Revenue eligible for royalty, per franchisee per period (semantic ID `m.royalty_base`) |
| **Royalty period** | The reporting interval (usually a month). It is *open* while invoices can change and *closed* when locked. |
| **Invoice locking** | Preventing changes to invoices in a closed royalty period. Changes require approved adjustments. |
| **Item 19** | The Financial Performance Representation section of the US Franchise Disclosure Document. Royalty and revenue numbers can carry legal weight here. |
| **Rollup** | Aggregating metrics from locations up to brand and portfolio level |
| **Benchmarking** | Comparing locations on the same metric definitions to find outliers and best practices |
| **Brand standards** | Workflows and templates (quotes, follow-ups) that the franchisor wants every location to use |
| **Field service** | Work done at the customer's site by technicians: scheduling, dispatch, routing, mobile app |
| **Money-touching workflow** | Any flow affecting money: payments, invoicing, tax, deposits, refunds, royalties |
| **Behavior parity** | The new platform reproduces the legacy system's observable behavior, especially money logic. This is ServiceMinder's main rewrite challenge. |
| **RLS (row-level security)** | Postgres feature restricting which rows a session can see. Used for tenant isolation. |
| **Tenant leak** | Data from one tenant (franchisee or brand) visible to another. A non-negotiable failure. |

## Factory and process

| Term | Definition |
|---|---|
| **Intent** | The PM's description of a problem worth solving: problem, who is affected, evidence, out of scope. It starts every change (`templates/intent.md`). |
| **Change** | One unit of work flowing through the workflow, from intent to done. It has an ID, state, profile, labels, and artifacts. It is also the unit of value in metrics. |
| **PM factory** | The agent stages that turn an intent into an approved spec: intake, planning, council, clarify, spec, readiness |
| **Build factory** | The agent and deterministic stages that turn an approved spec into accepted code: build, verify, review |
| **Software factory** | The whole governed system from signal to shipped and observed change. "Agents do the creative work; code owns the process." |
| **Control plane** | The local web app: kanban board, gates, profiles, templates, integrations, metrics |
| **Workflow engine** | Deterministic Node code that owns state transitions, policies, budgets, and loop caps. Agents can't change state. |
| **State machine** | The defined states and allowed transitions (doc 04) |
| **Gate** | A state where a human decides: G1 Framing, G2 Trade-offs, G3 Spec freeze, G4 Acceptance, G5 Outcome, R1 release. The CLI accepts the number or the name (`framing`, `trade-offs`, `spec-freeze`, `acceptance`, `outcome`), doc 04 §3. |
| **Gate owner** | A person in the org chart who is asked at a gate for a change: the gate is in their `owns.gates`, and their `owns.targets` match the change's target or their `owns.labels` intersect its labels. Advisory in K0: listed in the brief, not enforced (doc 04 §3.1). |
| **Org chart** | `company-os/org/people.json` (with `org/ORG.md`): 10 people, their gates, labels, targets, and twin consent. Only Alex ze PM is real; the other 9 are synthetic and never count as evidence (doc 10 §2.2). |
| **Digital twin** | A per-person model built from that person's past gate decisions and PM notes. At a gate it predicts what the person would decide ("We think <name>'s twin would say: …"), with rationale, confidence, and cited decisions. Needs the person's consent. Advises only, never decides (P28). |
| **Mini-gate** | A small human decision on a card, such as an abstention question or a clarification |
| **Deterministic gate / verify** | Code-run checks: tests, parity, tenancy, policy, health ratchet, secret scan. Not an LLM. |
| **Seat** | An agent role with its own prompt, model, tools, and context needs: triage, PM, UX, architect, performance, money, analytics, skeptic, privacy, security, spec writer, validator, builder, reviewers, retro, learn |
| **Council** | Multi-seat discussion of an intent: a fan-out round, then moderated rounds, with open items escalated to G2 |
| **Council log** | The PM seat's synthesis: agreed items, open items with options, collected requirements |
| **Decision card** | A G2 item: a question, options, who holds each option, and the human's decision |
| **Fan-out / fan-in** | Running agents in parallel on the same input, then merging the results |
| **Group chat with manager** | Moderated rounds where only seats with open objections speak |
| **Generator-verifier** | One agent produces and another (or code) checks it against explicit criteria, in a loop |
| **Handoff record** | The structured end-of-run report from builder or validator: work orders, commands with exit codes, assumptions, unchecked items. Evidence, not proof. |
| **Abstain** | An agent declares it can't proceed without guessing and asks the PM a question (P11) |
| **Profile** | A named configuration for a change: budget, speed, council depth, planning, model routing, QoS, templates, delivery tier (doc 05) |
| **QoS tier** | Bronze, silver, or gold bundle of readiness threshold, loop caps, reviewers, and G2 policy |
| **Degrade ladder** | Steps taken when budget runs low: fewer rounds, cheaper models, mandatory reviewers only, then blocked |
| **Model routing** | Choosing a model per seat from the complexity tier and seat overrides |
| **Template** | A versioned Markdown document definition with fields and required sections, used for every artifact (doc 06) |
| **Template set** | A named bundle of template versions |
| **OpenSpec** | The spec framework and CLI. A change has `proposal.md`, delta `specs/`, `design.md`, and `tasks.md`. Archiving merges deltas into `specs/`. |
| **Delta spec** | An ADDED, MODIFIED, or REMOVED requirement relative to the current spec |
| **Scenario** | A WHEN/THEN example of required behavior, with an Evidence line |
| **Living specification** | A spec kept in sync with the code over time (spec-anchored) |
| **Spec-first / spec-anchored / spec-as-source** | Böckeler's SDD levels. We are spec-anchored. |
| **Clarify** | A step that finds and resolves ambiguities before design (doc 16 §3) |
| **Readiness rubric** | The verifier's scoring of a spec, plus blocking checks (clarifications closed, right-sized, functional/technical separation) |
| **Validation contract** | Executable acceptance checks written from scenarios by the validator seat *before* the build, then protected (doc 14 §1) |
| **Vacuous check** | An acceptance check that passes before the build, so it doesn't test the change |
| **Work order** | A machine-readable build task: `traces_to`, acceptance criteria, dependencies, out of scope, allowed paths, size (doc 12 §3) |
| **Policy pack** | A versioned rule set (tenancy, money, owasp-api, observability, analytics, coding standards, privacy, security, accessibility, performance, resilience) checked during generation |
| **Policy rules P1–P28** | Non-overridable engine rules (doc 04 §4) |
| **Parity oracle** | Hand-written legacy fixtures for money logic. The builder can't read them, and they report typed mismatches only (P9). |
| **Health ratchet** | Lint, type, duplication, and complexity can't get worse than base (P13) |
| **Traceability matrix** | Intent → requirement → scenario → work order → code → test → gate → review → decision → deploy |
| **Constitution** | A one-page file of immutable principles that starts every context pack |
| **Company OS** | The governed knowledge vault (Obsidian-compatible Markdown in git) for team and agents (doc 10) |
| **Memory bank** | Böckeler's term for session-wide context. Here it is the Company OS. |
| **Semantic layer** | One machine-readable definition per business metric and entity (`company-os/semantic/`) |
| **Context layer / context broker** | The MCP service delivering scoped, fresh, provenance-tagged context to agents (doc 17) |
| **Context pack** | The minimal set of context items a seat needs for a stage |
| **Context graph** | The compiled graph of all foundation nodes and typed edges (`context/graph.json`) |
| **Freshness / stale flag** | Whether a context item is past `review-by`, or its linked code changed since it was written |
| **Provenance** | The source (file@commit) of every context item and claim |
| **Autonomy ladder** | Levels L0–L3 of human involvement per area, promoted by evidence and demoted on escapes (doc 14 §7) |
| **Retro** | A post-acceptance stage that proposes tuning edits to context, templates, seats, evals, and profiles |
| **Learn / G5** | Post-release outcome check against the success metric: keep, iterate, or cancel |
| **Trace** | A stored record of one agent call: context, tool calls, output |
| **Trace scorer** | An LLM-as-judge classifier grading one dimension on sampled traces. A trend, not a gate. |
| **Factory benchmark** | Frozen past changes with planted defects. Process changes must catch at least as many before adoption. |
| **Negative control test** | A test proving a guardrail holds, for example that the builder can't write to protected paths |
| **Delivery tier A / B** | A: release = merge locally. B: full local path with Forgejo, CI, k3d, Argo CD, and observability (doc 15). |
| **Scoring model** | A versioned, pluggable prioritization or sizing definition (inputs, scales, formula or classes). Examples: ICE, RICE, PIE, WSJF, MoSCoW, Kano, CD3, Value/Effort, weighted (doc 19). |
| **ICE / RICE / PIE** | Impact×Confidence×Ease; Reach×Impact×Confidence÷Effort; (Potential+Importance+Ease)÷3 |
| **WSJF** | Weighted Shortest Job First = (user-business value + time criticality + risk reduction/opportunity enablement) ÷ job size |
| **MoSCoW** | Must / Should / Could / Won't (this time) classification |
| **Kano** | Classifies features as must-be, performance, attractive, indifferent, or reverse, from functional and dysfunctional survey answers |
| **Cost of delay / CD3** | Value lost per unit of time by not having the change. CD3 = cost of delay ÷ duration. |
| **Estimator seat** | Agent that proposes scoring inputs with evidence. It never sets the score (P19). |
| **Ranking policy** | Combines scores and classes with hard constraints (dependencies, WIP, interleaving, pins) into a backlog order |
| **Theme / Epic / Feature / User story / Task / Bug / Spike / Enabler** | Work hierarchy levels (doc 20). Feature = one change = one OpenSpec change. Story = OpenSpec requirement. Task = work order. |
| **INVEST** | Story quality check: Independent, Negotiable, Valuable, Estimable, Small, Testable |
| **Epic hypothesis** | "For {who}, who {problem}, the {initiative} is a {solution} that {benefit}; we'll know we're right when {indicator}" |
| **Capacity allocation** | Share of capacity per theme, enforced in ranking |
| **Incident** | An unplanned impact on the demo app or the factory, with its own lifecycle: detected → triaged → mitigating → mitigated → resolved → postmortem → closed (doc 21) |
| **SEV1–SEV4** | Incident severity. `money` and `tenancy` are at least SEV2. |
| **Incident commander (IC)** | The human who owns incident decisions |
| **Investigator seat** | Read-only agent that correlates an incident with changes and deploys and proposes hypotheses with evidence |
| **Runbook** | Mitigation steps in `company-os/runbooks/`, manual or allowlisted-automatable |
| **Mitigate first** | Restore service before diagnosing. The fix goes through the factory. |
| **Freeze / error budget** | Release block on an area during a SEV1/SEV2 or after its SLO budget is exhausted (P22) |
| **Postmortem / PM1** | Blameless review. Action items must exist as changes before close, at the PM1 gate. |
| **MTTA / MTTM / MTTR** | Mean time to acknowledge, to mitigate, to restore |
| **Inbound trigger** | A message in Slack, Linear, Jira, or GitHub that creates a draft change or answers a mini-gate (doc 22 §1) |
| **Night shift / morning gate queue** | Factory runs non-gate stages unattended. Humans clear a sorted queue of decisions in one sitting (doc 22 §2). |
| **Live context** | Current health, incidents, freezes, prod metrics, and dependencies served by the context broker with `as_of` timestamps |
| **Capability catalog** | The curated list of tools and skills seats may use (doc 22 §4) |
| **DPMO** | Defects per million opportunities. Here: escaped defects per million accepted scenarios. |
| **Self-hosting** | The factory builds and improves itself as a target (`target: factory`), in parallel with the demo app (doc 18) |
| **K0 (kernel zero)** | The minimal hand-built factory that bootstraps self-hosting. Everything after it ships through the factory. |
| **Pinned factory release (vN)** | The immutable factory version that processes changes. "Build with N, ship N+1." It supports one-command rollback. |
| **Kernel-protected paths / `factory-kernel`** | Engine state machine, policies, gate runner, budget, benchmark, constitution. Changes fall under P18. |
| **Target** | `factory` or `demo-app`: which product a change modifies |
| **Non-functional labels (`pii`, `security`, `ui`, `perf`)** | Labels that, with `data-migration`, bring a council seat, a mandatory reviewer, a policy pack, and deterministic checks (P23, doc 12 §9). `pii`: stores or processes personal data. `security`: auth, payments, integrations, new endpoints, file handling. `ui`: user-facing UI. `perf`: performance-sensitive, added automatically when routes change. The label → seat step is designed and deferred in K0 (P23 not wired, [DEFERRED](DEFERRED.md) §1): seats run when the profile lists them, and an intent can add one through `overrides`. |
| **Data classification** | A tag on every new column: `-- class: pii\|sensitive\|internal\|public`. An untagged column fails verify. |
| **RPO / RTO** | Recovery point objective (how much data may be lost, as time) and recovery time objective (how long a restore may take). Targets are in `company-os/nfr-baseline.md`. |
| **BCP / DRP** | Business continuity plan and disaster recovery plan. Here: the backup runbook, restore drills, and the DR incident scenario (doc 15 §10, doc 21 §11). |
| **Restore drill** | A monthly `fast` change that restores the latest backup into a scratch namespace and records restore time and data age against RTO and RPO |
| **Ops readiness** | The R1 checklist in Tier B: runbook, alerts, tested rollback, and a restore drill within 30 days |
| **Control map** | The table linking SOC 2 and ISO 27001:2022 controls to factory evidence (doc 12 §9.2). Evidence support, not certification. |
| **Feature flag** | A registered switch (key, owner, expiry) that targets portfolio, franchisor, or franchisee, plus a percentage of locations. Every feature change ships behind one (P25). |
| **Flag debt** | Flags past their expiry, or at 100% longer than `release.flagMaxAgeDays`. Each one creates a cleanup change (DiagMtrc22). |
| **Canary** | Releasing to a small share first and widening only after automated analysis passes. Argo Rollouts in Tier B, flag-based in Tier A (P27). |
| **Canary analysis** | The automated check at each canary step: error rate, p95 against budget, and guardrail metrics. Its record is release evidence. |
| **Experiment (A/B)** | An optional, pre-registered comparison of flag variants across locations, read out by the engine (P26, doc 12 §10.3) |
| **Pre-registration** | Fixing the primary metric, guardrails, and sample size at G3, before any data is seen |
| **MDE** | Minimum detectable effect: the smallest change the experiment is sized to detect |
| **Randomization unit** | What gets assigned to a variant. Default the location (franchisee), never the individual user. |
| **Post-release assessment** | The engine-computed review of a released change (success metric, guardrails, adoption, escapes, cost, feedback) that G5 decides on (doc 11 §3.1) |
| **Learn window** | Days after release before the assessment runs (`learn.windowDays`, 14 in the POC; the north star uses 30) |
| **Seeded defect** | A deliberately planted latent bug used to demonstrate incident handling, labelled as seeded |
| **Job (jobs to be done)** | What a persona is trying to get done, stated without a solution, e.g. "close a royalty period". The unit of a job map. |
| **Job map** | A persona's job broken into the eight Ulwick steps (define, locate, prepare, confirm, execute, monitor, modify, conclude) with 3–6 desired outcomes. Lives in `company-os/customers/jobs/`, ID `job.<persona>.<job>`, always a hypothesis until real interviews (doc 10 §2.1). |
| **Desired outcome** | A measurable statement of how a persona judges a job step, phrased "Minimize the time it takes to …" or "Minimize the likelihood of …". ID `job.<persona>.<job>.oN`. Linked to a semantic metric ID, or marked `metric: none yet`, and measured at G5 (doc 11 §3.1). |
| **Opportunity score** | Ulwick's `importance + max(importance − satisfaction, 0)` for one desired outcome. Registered in doc 19 §3.1 but disabled until a real survey data source exists (P19). |
| **Design system** | The versioned tokens and components that style a UI. Two exist: `DESIGN.md` (control plane) and `demo-app/DESIGN.md` (demo app). A change pins one as `<file>@<version>` (doc 06 §4.1). |
| **Design token** | A named value in a design system, such as `--color-brand-primary` or `--font-body`, defined once as a CSS custom property. Component CSS uses tokens, never raw values. |
| **Brand overlay** | A per-franchisor file, `company-os/brands/<franchisor>.design.md`, that overrides only the demo app's color and typography tokens. Resolved per tenant and checked for AA contrast (doc 08 §1.1). |

## Metrics shorthand
See [doc 13](13-metrics.md). In brief:
- **M1** unplanned human touches per accepted change
- **M2** acceptance rate, **M2f** first-pass acceptance
- **M3** discard ratio
- **M4** lead time, **M5** human wait share
- **M6** change failure rate
- **M7a** gate catches, **M7b** escape rate
- **M8** spec defect rate
- **M9** 30-day rework
- **M10** traceability coverage
- **M11** cost per accepted change, **M11w** waste ratio
- **M12** human minutes
- **DiagMtrc28** twin agreement rate: share of gate decisions where the twin's prediction matched the human
- **O1–O5** production metrics: deploy frequency, DORA lead time, MTTR, customer defects, outcome hit rate
- **Ambiguity tax** = rework caused by vague requirements, seen in M8 and M3
- **Human touches per outcome** = M1
- **DORA** = deployment frequency, lead time for changes, change failure rate, time to restore
