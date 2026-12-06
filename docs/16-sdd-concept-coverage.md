# 16. Spec-driven development: concept coverage

Sources: specdriven.ai, and Birgitta Böckeler, "Understanding Spec-Driven-Development: Kiro, spec-kit, and Tessl" (martinfowler.com, *Exploring Gen AI*).

## 1. Our SDD level

Böckeler distinguishes three levels:

| Level | Definition | Our position |
|---|---|---|
| Spec-first | A spec is written before the task and guides it | **Yes.** Every change goes through intent → spec → G3 before build. |
| **Spec-anchored** | The spec persists after the task and guides how the feature evolves | **Yes, this is our target.** OpenSpec `specs/` is the living truth. Archiving merges each change's deltas. Any later behavior change starts as a spec delta. |
| Spec-as-source | Humans edit only specs, and code is generated and never hand-edited | **No, deliberately.** It risks repeating model-driven development's rigidity, compounded by LLM non-determinism ("the same prompt need not produce the same patch"). We keep code reviewable and editable, and use traceability (M10) to keep specs and code linked. |

**Memory bank vs spec** (Böckeler): `company-os/` is the **memory bank**, with context for every session: rules, architecture, product. `openspec/` holds **specs**, which are feature-scoped. The two are kept separate on purpose.

## 2. specdriven.ai workflow mapped to ours

| specdriven.ai stage | Checkpoint | Our equivalent | Gap closed in this doc |
|---|---|---|---|
| 0 **Constitution** (setup guardrails) | Team alignment | `company-os/constitution.md` (new, §4), plus policy packs (doc 12) and the policy rules P1–P27 (doc 04) | Constitution named as one explicit file |
| 1 **Specify** (what and why) | Stakeholder review | intent → triage → G1 framing → council → OpenSpec `proposal.md` + delta `specs/` | n/a |
| 2 **Clarify** (remove ambiguity) | Developer verification | Previously implicit in the skeptic seat and readiness | **An explicit clarify step** (§3) |
| 3 **Plan** (technical blueprint) | Architectural review | `design.md` (data model, API contracts, NFRs, tenancy, money, events), approved at G3 | An "Integration points" section added (§5) |
| 4 **Tasks** (atomic decomposition) | Scope and order review | work orders (doc 12 §3), approved at G3 | **A size guard**: 1–4 hours, one PR (§5) |
| 5–6 **Implement and iterate** | Validate against the spec | build → verify → review → G4, with the validation contract (doc 14 §1) | n/a |

## 3. New: the clarify step (inside `spec`, before the design is drafted)

1. The clarifier role is played by the skeptic seat with a clarify brief. It reads the proposal and delta specs and lists ambiguities, by category: **empty states, error handling, permissions and tenancy, boundary values, concurrency, money rounding, time zones and periods, undefined glossary terms**.
2. Each ambiguity is either answered from the Company OS, with a citation, or becomes a **clarification question** to the PM. That is a mini-gate on the card, and it counts in M8.
3. Answers are written to a `## Clarifications` section in `proposal.md` as Q, A, source, and date. They become binding input to `design.md` and to the validation contract.
4. The readiness verifier fails any spec that still has open clarifications.

## 4. New: `company-os/constitution.md`

This is a single short file (one page or less) of **immutable principles** that every agent prompt starts with. It is the first entry in every context pack, which also helps prompt caching. It contains:
- Stack and architecture invariants: TypeScript/Node, Postgres RLS, modular boundaries, REST for the demo.
- Non-negotiables: tenancy isolation, integer money, a single rounding point, no secrets, audit on money changes.
- Quality bar: the code-health ratchet, tests come from specs, an unexercised path is unverified.
- Process invariants: agents don't transition state, the author is not the reviewer, abstain rather than guess.

Changing it requires a change of its own under the `thorough` profile, with a factory-benchmark re-run (doc 14 §9). This is the "team alignment" checkpoint.

## 5. Template additions

- `proposal.md` gets a `## Clarifications` section (§3).
- `design.md` gets a `## Integration points` section: existing modules and APIs touched, the contracts that must stay compatible, and the migration order. This covers specdriven.ai's "System Integration" principle.
- **Work-order size guard**: each work order declares `estimate: S|M` (S ≈ 1–2 h, M ≈ 2–4 h of human-equivalent work) and `expected_diff_lines`. The readiness verifier rejects L-sized work orders and requires a split. The verify stage flags diffs larger than 2× the expected size (DiagMtrc3).
- **Right-sizing**, which answers Böckeler's "one workflow for all sizes" critique: spec size is budgeted by complexity, so a bug fix never becomes 4 user stories with 16 acceptance criteria.

| Complexity | Max requirements | Max scenarios | design.md |
|---|---|---|---|
| low | 2 | 5 | optional ("n/a + reason" allowed for most sections) |
| medium | 5 | 15 | required, concise |
| high / critical | 10 | 40 | required, full |

Over-budget specs fail readiness with "split or justify."

## 6. Böckeler's critiques and our answers

| Critique | Our countermeasure |
|---|---|
| **One workflow for all problem sizes** | Profiles (fast, standard, thorough), the fast lane, the spec size budget (§5), and planning that splits large intents |
| **Reviewing verbose markdown instead of code** | G3 shows **only the delta specs and the executable validation contract** (tests the PM can read as scenarios), plus a one-screen summary. Word limits per field. The `verbosity` scorer. Human review minutes are measured (M12). |
| **False sense of control** (agents ignore instructions, duplicate code, over-apply rules) | Control lives in **deterministic gates**, not in instructions: P9 oracle blindness, P10 protected tests, P13 health ratchet, P17 handoff re-verification, allowed-path checks. Instructions are advice. The gates enforce. |
| **Functional vs technical separation is hard to hold** | OpenSpec keeps them apart: `proposal.md` and `specs/` are functional (behavior, scenarios), and `design.md` is technical. A readiness rubric criterion flags implementation detail inside `specs/` (§7). |
| **Unclear target user (developer or PM?)** | Explicit: the **PM owns intent, specs, and acceptance**, the architect seat and engineers own `design.md`, and G3 is approved jointly. The PM role is in doc 11. |
| **Bad fit for large, unclear problems** | Large or fuzzy intents go through **planning** (slices, prototype, unknowns first) before any spec. A throwaway prototype is allowed (§8). |
| **Model-driven development parallels: rigidity plus non-determinism** | We stay spec-anchored, not spec-as-source (§1). Benchmarks report distributions over several runs. |
| **Brownfield adoption is harder** | **Spec recovery**: the recover stage (doc 12 §6) can reverse-engineer a baseline spec from existing code, as Böckeler did with Tessl. The demo-app seed gets a recovered baseline spec in Phase 0. |
| **"Verschlimmbesserung"** (making things worse while trying to improve them) | Process changes must pass the factory benchmark and show an improvement in M1, M8, or M12 without worsening M7b. Profile A/B tests (doc 05 §5). |

## 7. Readiness rubric additions
- **Clarifications closed**: no open clarification questions.
- **Right-sized**: within the §5 budget for the complexity tier.
- **Functional/technical separation**: `specs/` contains behavior only, with no table names, libraries, or code paths.

## 8. Concept coverage matrix (specdriven.ai)

| Concept | Where it lives |
|---|---|
| Spec-Driven Development (spec before code, the spec as source of truth) | The whole flow, at the spec-anchored level (§1) |
| **Ambiguity tax** | Measured as M8 (spec defect rate) and M3 (discard ratio). Countered by clarify (§3) and abstentions (P11). |
| **Vibe coding** | Allowed **only** as a throwaway prototype in planning (`planning.prototype: true`). It is never merged, and it is labelled `prototype` in traceability. |
| Vibe engineering / intent-driven work | The intent template (doc 06), G1 framing |
| **Intent** (what and why) | `templates/intent.md`, OpenSpec `proposal.md` "Why" |
| **Atomic decomposition** / systematic decomposition | Work orders with the size guard (§5), and planning slices |
| **Persistent context** | `company-os/` memory bank, the constitution, living specs |
| JITware | Out of scope. Closest equivalent: the fast lane for tactical changes. |
| Specification as truth | OpenSpec `specs/`, with archive merging deltas |
| Upfront clarity and rigor | Council NFR seats, clarify, readiness rubric |
| Test-driven guardrails | Validation contract (doc 14 §1), deterministic gate |
| System integration | `design.md` "Integration points" (§5) |
| Living specifications | OpenSpec deltas and archive. Spec-first post-merge changes. |
| Structured organization | Templates registry (doc 06), the repo layout (doc 03 §2) |
| Human orchestration | Gates G1–G5 and R1, abstention mini-gates, the autonomy ladder |
| Explicitness | Readiness rubric, scenario evidence lines, no "TBD" |
| Executable intent | Work orders, plus scenarios compiled into acceptance tests |
| Iterative refinement | Spec ↔ readiness loop, council rounds, G3 revise |
| Constitution / specification / plan / tasks artifacts | `constitution.md` / `proposal.md` + `specs/` / `design.md` / `tasks.md` + work orders |
| Embed tests in specs from the start | The Evidence line in each scenario, and the validation contract written before the build |
| Commit only when validated by AI and human | Deterministic gate, reviewers, then G4 (human) |
| Treat specs as version-controlled code | Everything is in git, and template and spec changes are reviewed |
| Spec-first changes after merge | Any behavior change requires a change with a spec delta. Direct edits break traceability (M10) and are flagged. |
| Phase checkpoints | Constitution change review, G1, clarify Q&A, G3 (architecture and work orders), G4, R1 |
| Spec-driven regeneration | **Partial.** A spec delta triggers a new change that rebuilds the affected work orders. We do not regenerate whole files (we are not spec-as-source). |
| Initialization (scan repo, reference constitution, generate stories) | Recover stage plus the context index |
| Execution with consistency and contract checks | Verify stage, policy packs, the traceability matrix |
| Roles: developer as architect and reviewer, AI as executor, stakeholders, checkpoint reviewers | Seats (doc 03 §4), gates and approvers (doc 04), the PM role (doc 11) |
| Anti-pattern: skipping planning | The spec size budget and planning phase. The fast lane still requires a spec (small, but not none). |
| SDD overhead and rigidity for small changes | The `fast` profile, the size budget, the autonomy ladder |
| Agentic enterprise / offloading / agentic development / "shed and shift" | Autonomy ladder (doc 14 §7), and the PM operating model (doc 11): routine work is offloaded and focus shifts to framing, decisions, and outcomes |
