# 01. Context and research

## 1. ServiceMinder: the situation we are designing for

Sources: the Product Manager and Senior Software Engineer (TypeScript) job posts, and the blog posts "10 Questions to Evaluate Your Operations Software for 2027," "8 things franchise leaders need to know about AI," and "6 Pitfalls of Building a Custom Tech Tool." Also the Franchisors use-case page and the Developer Resources page.

### Company and transformation
- A 14-year-old operations platform for home and commercial service **franchise** brands. It covers lead management, scheduling, routing, proposals, invoicing, royalty reporting, and the technician mobile app.
- After private-equity investment (Greenridge Growth Partners), the company is "operating like a startup." It is **rebuilding the platform from scratch** as a TypeScript modular monolith on Postgres, with GraphQL, Azure, and Linear.
- The new system replaces one that "thousands of franchise locations run their business on today."

### Engineering challenges, as they state them
| Challenge | Implication for the POC |
|---|---|
| The hard part of the rewrite is **matching existing behavior**. Money logic is tested against the current system. | A parity-fixture "legacy system" that the factory must match |
| **Tenancy is non-negotiable**: row-level security on every query, and leaks are a known risk | Tenant-leak tests as a deterministic gate. Tenancy-labelled changes force human gates. |
| **Agents write most code and tests** and do the first review pass. Engineers specify, decide, and review. | The whole factory model |
| Specs must be **detailed enough for agents to build and test against** | OpenSpec scenarios plus a readiness verifier |
| **Release gates should block bad releases** without relying on human review | A deterministic gate stage that code runs, not an LLM |
| Observability from day one | An event log per change, and events defined in every spec |
| "If it's not in Linear, it doesn't exist" | Adapter model: the kanban board for now, with Linear, Jira, and Slack pluggable |

### Product and domain pain points, from the blog
1. **Network visibility.** Rollups are built by hand from stale numbers.
2. **Three-tier hierarchy**: portfolio → franchisor → franchisee, with permissions that flow down. Leaks between franchisees are a risk.
3. **Brand consistency.** A franchisor "can't mandate consistency the way an enterprise HQ can."
4. **Royalty reporting** from recorded work, not self-reported. It carries legal weight in Item 19 disclosures.
5. **Territories** are "a contracted exclusivity right, not a sales region."
6. **Repeatable onboarding.** New owners shouldn't rebuild what headquarters already solved.
7. **Integrated payments.** Otherwise reconciliation becomes manual work.
8. **Data consistency for AI.** "AI is only as good as the data underneath it."
9. **Field adoption.** Technicians fall back to paper and text messages.
10. **Knowledge concentration.** Know-how "goes with" the few people who hold it.

### What the PM role asks for (mapped to this POC)
| Posting line | Where the POC shows it |
|---|---|
| Start with the problem, not the feature request | The intake and framing gate (G1) |
| Prototype before anyone builds | The optional planning or prototype step, and the fast lane |
| Write for humans and agents | OpenSpec artifacts and the readiness verifier |
| Own what gets built, and catch what's plausible but wrong | The skeptic seat, the deterministic gate, and the acceptance gate (G4) |
| Think bigger than the ticket | The planning phase finds patterns and splits work |
| Get knowledge out of people's heads | `company-os/` and decision records |
| Eliminate your own toil | The orchestrator automates triage, synthesis, and release notes |
| Design event tracking from scratch, and define success before you ship | Required events and metrics sections in the spec, plus the control plane's own event taxonomy |
| Where AI output fails and how you design around it | Verifiers that are code, capped loops, and non-overridable human gates |

## 2. Sources we borrow from

| Source | What we take | What we leave |
|---|---|---|
| **OpenSpec** (openspec.dev, v1.3.0 installed locally) | The change format: `proposal.md`, delta `specs/`, `design.md`, and `tasks.md`, plus the explore → propose → apply → verify → archive flow | Nothing. It is the contract between the PM factory and the build factory. |
| **BMAD Method** | Persona seats (analyst, PM, UX, architect, PO, developer, test architect), the readiness check that loops back, and fast lane versus full depth | Its full ceremony and token cost |
| **BMAD-FKS** | One context index that points agents at every knowledge source | The tool itself, which isn't needed for a single repo |
| **"Learning how to BMAD"** | Keep each agent's context small, resolve unknowns in the first stories, automate traceability | n/a |
| **cbeeswax/software-factory** | Only a deterministic script can advance state. Also: charter files, risk-routed reviewers, human gates that agents can't override, per-job worktrees, a retro step. | The code. We build a minimal factory of our own. |
| **ClickHouse Loom** | Shared memory with authorship and versioning, and code-linked memories that are flagged when the code changes | The runtime, since Docker and ClickHouse are too heavy. It is a v2 memory option. |
| NTT DATA AIVista, "Beyond the project manager" | The PM supplies context and defines quality, and approves at decision points. "AI builds, the human approves." "Autonomous reasoning, supervised action": irreversible actions (merge, release) need a human. **Segregation of duties**: the author model is never the reviewer (P8). The metric **human touches per outcome**. | The claim of ~100% AI-generated artifacts, and the 7-year audit retention (regulated-industry context) |
| NTT DATA AIVista, "Part 2: Inside the self-correcting agent" | Targeted revisits: rework only what failed. **Typed verifier verdicts.** A **verifier that never reveals the stored value**, so corrections come from the source (P9). **Lock confirmed fields** (P10). **Abstain rather than guess** (P11). Attempt history, never repeating a failed guess (P12). A capped number of rounds, then a human. | The document-extraction domain specifics |
| Opsera, "Software factory model" | Define, design, build, govern, deliver. **Living specifications.** Machine-readable **work orders** (`traces_to`, `acceptance_criteria`, `dependencies`, `out_of_scope`, `owner`). **Governance during generation** through policy packs, with violations blocking stages. Architecture approval before implementation. **Legacy intent recovery.** Traceability matrix. Rework-rate and traceability-coverage metrics (doc 12). | The vendor platform, and the Gartner statistic |
| prompt2bot, "Software factories and subordinate metrics" | Primary objective plus **subordinate constraints** enforced mechanically: net-LOC discipline, a code-health ratchet (P13), agent budgets. Budget exhaustion is a signal to fix the spec or code (P14). | n/a |
| Warp, "LLM-as-a-judge scoring" | Single-dimension **trace scorers** with categorical pass/fail, sampled (~3% of tokens), read as **trends, not gates**, with batch failures feeding the self-improvement loop (doc 13 §6) | We add human–judge agreement calibration, which Warp doesn't describe |
| GitLab, "Software factory performance measurement" | DORA kept separate from AI-task measures: acceptance rate with pending shown separately, cost, human effort, time to acceptance, post-acceptance rework. **Reporting rules** and a **diagnostic playbook** (doc 13 §5). | Universal targets |
| Factory.ai: "What is a software factory," news post, "How enterprises automate," "Missions" | A **validation contract** written before implementation, by a separate validator. "An **unexercised path is unverified**." Structured **handoffs treated as evidence, not proof**. Policy questions go to the owner. Serial features with parallel read-only work. Model per role. **Graduated autonomy.** Separate audit, telemetry, and traces. Negative control tests. Retesting a revised procedure before giving it more authority (doc 14). | Product claims, VPC and airgap deployment, customer productivity figures |
| specdriven.ai | Constitution → specify → clarify → plan → tasks → implement, with a checkpoint per phase. The 12 principles. The "ambiguity tax." Atomic decomposition (1–4 h, one PR). Vibe coding as a risk (doc 16) | Marketing terms (JITware, "shed and shift") are only mapped |
| Böckeler / martinfowler.com, "SDD tools" | Spec-first, **spec-anchored**, and spec-as-source levels. Memory bank vs spec. The critiques: one size for all problems, markdown review overload, false sense of control, functional/technical blur, MDD parallels, Verschlimmbesserung (doc 16 §6) | Tool specifics (Kiro, spec-kit, Tessl) |
| DataHub, "Context layer vs semantic layer" | A **semantic layer** (one calculation per metric) plus a **context layer** (rules, lineage, freshness, policy, ownership, provenance, workflow state) on a governed **foundation**: "both consume context, neither produces it" (doc 17) | The vendor platform and survey statistics |
| Puneet Singh, "From SDLC to Software Factories" (LinkedIn) | Six components (all mapped). New for us: **inbound triggers from existing tools**, **24×7 cadence** with a morning gate queue, **live context** (health, incidents, metrics, dependencies), **curated capabilities**, elastic sandboxes, and the Six Sigma question, answered as DPMO per scenario (doc 22) | The article has no diagrams in its text. Company examples are cited only. |
| Medium, "Context management in agentic AI" | Not read (the page returned HTTP 403) | n/a |
| Medium, "How I built a mini software factory" | Not read (the page returned HTTP 403) | n/a |

## 3. Orchestration patterns: where each one is used

| Pattern | Used for |
|---|---|
| Sequential pipeline | The overall lifecycle, driven by a deterministic state machine |
| Event-driven / shared state | The handoff between the PM factory and the build factory. Each factory polls change state. |
| Fan-out / fan-in | Council round 1, where positions are written independently to avoid anchoring, and risk-routed reviews |
| Group chat with a manager | Council rounds 2 and later. Only seats with open objections speak. |
| Generator-verifier | Spec readiness (an LLM verifier with a rubric) and build (code verifiers: tests, parity, tenancy) |
| Handoff | Intake triage into the fast lane or full depth |
| Magentic | **Not used.** An adaptive ledger with no fixed path conflicts with auditability. |
| Hierarchical | PM lead and engineering lead, flattened, because Claude Code subagents can't spawn subagents. The Node orchestrator calls `claude -p` once per agent. |
