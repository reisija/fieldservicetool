# 22. Operating cadence, workflow integration, live context

Source: Puneet Singh, "From SDLC to Software Factories" (LinkedIn, Mar 2026). It describes six components: orchestration, sandboxed execution, context layer, curated capabilities, workflow integration, guardrails, plus a 24×7 extension. Most are already covered (docs 03, 12, 14, 17). This doc adds the parts we were missing.

## 1. Inbound triggers: work starts where people already are

> "Developers don't want another dashboard." Agents should be triggered from existing tools ("@agent fix this bug").

The adapters (doc 03 §6) become **two-way**. A new optional capability, `intake`, turns messages in other tools into **draft** changes. Nothing skips G1.

| Trigger | Becomes | Guardrail |
|---|---|---|
| Slack: `@factory bug: royalty total off for location 12` in a channel | `draft` bug (doc 20) with the message as evidence, linked to the thread | Triage runs. The PM confirms at G1. The reporter is recorded as a stakeholder. |
| Linear or Jira issue labelled `factory` | `draft` feature or bug, with the parent mapped through the hierarchy adapter (doc 20 §8) | The same G1 |
| GitHub issue or PR comment `/factory …` | `draft`, or an answer to an abstention (P11) | Only from allowlisted users |
| Control plane "New intent" | `draft` | n/a (reference adapter) |
| Incident postmortem action (doc 21) | `draft` with `linkType: fixes`/`tunes` | Its parent is required |

**Gate decisions from tools (later):** G1, G2, and mini-gates (abstentions, clarifications) can be answered in Slack or Linear through the adapter's `pollGateDecisions`. **G3, G4, PM1, R1, and P21 mitigation approvals stay in the control plane**, because they need the full evidence view. The control plane is the reference adapter, not a mandatory dashboard.

Non-engineers (PM, design, support, franchisor-facing staff) can start work through the same triggers. That is the point of a company-wide factory.

## 2. Operating cadence: a 24×7 factory with human-hours gates

> "Factory finishes the work, which is then picked up by the human the next morning." (Comarch, via Factory.ai)

| Window | Factory does | Humans do |
|---|---|---|
| **Night shift** (scheduled, e.g. `/loop` or cron at 01:07) | Runs every non-gate stage that is ready: council rounds, spec loops, builds, verify, reviews, trace scorers, benchmark runs, nightly post-merge checks, context graph rebuild, stale-context scan | n/a |
| **Morning gate queue** | Presents a **sorted queue**: incidents first, then G4 (closest to value), G3, G2, G1, then mini-gates. Each item has a one-screen summary and an estimated decision time. | Clear the queue in one sitting (M12 and DiagMtrc8 show how long it takes) |
| **Day** | Re-runs stages unblocked by decisions. Handles inbound triggers. | Discovery, interviews, framing new intents, epic and theme work |
| **Weekly** | Planning digest: ranked backlog deltas (doc 19), theme allocation vs actual, metric trends, retro proposals awaiting decision | **Weekly planning** (instead of quarterly). Approve or deny retro tuning proposals. Adjust allocation. |
| **Monthly** | Factory health report (doc 13), autonomy ladder promotion proposals (doc 14 §7), benchmark growth, restore drill as a `fast` change (doc 15 §10.3) | Review autonomy levels and policy changes |

Rules:
- Night-shift spend has its own cap (`cadence.nightBudgetUsd`), and the runaway self-check (doc 21 §3) applies.
- No night-shift work starts a new change past G1, merges anything, or releases anything. P5 and P21 still hold, so night work always stops at a gate.
- Incidents page the IC immediately regardless of the window. Only SEV1/SEV2 page at night. SEV3/SEV4 wait for the morning queue.

## 3. Live context in the context layer

Doc 17's broker serves mostly *static* context (rules, specs, decisions). The article's point is that agents also need **live** context: services, logs, metrics, incidents. The broker gains these tools:

| Tool | Returns | Used by |
|---|---|---|
| `live_health(area)` | Current SLO status, error budget remaining, open incidents, active freezes (P22) | planner, architect, builder (avoid frozen areas), investigator |
| `recent_incidents(area, days)` | Incidents and postmortems touching the area, with their action items | skeptic, architect, money/tenancy seats (learn from past escapes) |
| `prod_metrics(metric_id, window)` | Semantic metric values from the running app (Tier B) or the seeded dataset (Tier A) | estimator (Reach, cost of delay), learn seat, PIE "potential" |
| `dependency_map(module)` | Callers, dependents, and shared interfaces from the code index and the OpenAPI document | architect, builder, the parallelism check (doc 14 §5) |
| `recent_changes(area, days)` | Accepted and released changes with their diffs and deploys | investigator, reviewers |

Live items carry `as_of` timestamps. They count as **critical** for freshness (C2) when an agent's decision depends on them, for example "this area is frozen."

## 4. Curated capabilities: few, well-designed tools per seat

> "The quality of tools matters more than the quantity."

- A **capability catalog**, `company-os/capabilities.md`, lists the tools and skills the factory exposes: `run_checks`, `run_acceptance(scenario)`, `open_worktree`, `context_pack`, `lookup_term`, `start_app_isolated`, `capture_api_trace`, `capture_screenshot`, `propose_input` (scoring), `propose_hypothesis` (incident).
- Each seat's allowlist is drawn **only** from the catalog (doc 03 §4), with a short description and a negative control test per tool (doc 14 §9).
- Adding a capability is a `target: factory` change, reviewed like code. The `efficiency` scorer flags seats that fall back to raw shell when a curated tool exists.

## 5. Elastic sandboxed execution (Tier B option)
In Tier A, each change gets its own git worktree on the local machine, with a parallelism limit from the profile. In Tier B (doc 15), builder and validator runs can instead execute as **Kubernetes jobs in k3d**: one pod per work-order run, an isolated network policy, and an ephemeral Postgres for tests. That allows scaling from a few to dozens of concurrent sandboxes on a bigger machine, without changing the engine. The runner gets a `sandbox: worktree | k8s-job` setting.

## 6. "What does Six Sigma mean for software factories?"

The article ends with this question. Our answer is to treat each **scenario** as an *opportunity* and each **escaped defect** as a *defect*.

| ID | Metric | Formula |
|---|---|---|
| DiagMtrc19 | **DPMO** (defects per million opportunities) | `defect.escaped` ÷ accepted scenarios × 1,000,000 over the window. The sigma level comes from the standard DPMO table. |
| DiagMtrc20 | **First-time yield** | Work orders that pass verify on the first attempt ÷ work orders (complements M2f) |
| DiagMtrc21 | **Rolled throughput yield** | The product of first-pass yields across readiness, verify, review, and G4 |

These are diagnostics, read alongside M7b. They give a manufacturing-style quality vocabulary, which fits the factory analogy and is familiar to ops-minded stakeholders.

## 7. Plan impact
| Item | Target | Notes |
|---|---|---|
| F13 Inbound triggers (Slack, Linear, GitHub) + gate answers from tools | factory | Needs H1 (a Linear workspace) for a real demo. Otherwise a mock Slack. |
| F14 Cadence scheduler + morning gate queue + weekly digest | factory | It can start as `/loop` plus a sorted queue view |
| F15 Live context tools in the broker | factory | `live_health` and `recent_incidents` first. `prod_metrics` needs Tier B or seeded data. |
| F16 Capability catalog + k8s-job sandbox | factory | The catalog first. The k8s sandbox is a stretch item, Tier B only. |
