# 14. Validation contracts, handoffs, and graduated autonomy

Adapted from Factory.ai: "What is a software factory," "Software factory" (news), "How enterprises automate software development," and "Multi-agent architecture: Missions." This is vendor content. We take the mechanisms and ignore the product claims.

## 1. Validation contract written before implementation

> The contract "defines correctness independently of implementation." Checks should reject a plausible solution that misses the requirement.

**Change to our flow:** at `spec`, a **validator seat**, separate from the builder and using a different model (P8), turns every OpenSpec scenario into executable acceptance checks *before* any build runs:
- `demo-app/test/acceptance/<change>/*.test.js` for API checks, and `qa/<change>/*.flow.json` for user-path flows (§2)
- Each check is tagged with its scenario ID and **fails** against the current code. This is checked mechanically: a check that passes before the build is flagged as `vacuous`.
- G3 approves the spec, design, work orders, **and the validation contract** together.
- After G3 these files are protected paths (P10). The builder implements against them and cannot change them. A builder that believes a check is wrong must **abstain** (P11). Only the PM can reopen the contract, through `spec`.

This replaces "the builder writes the tests" for acceptance-level checks. The builder still writes unit tests for its own code.

## 2. An unexercised path is unverified

> "Treat an unexercised path as unverified, even when the rest of the checks pass."

- A new **QA validator** step at `review` launches the demo app (API + web) on an isolated PGlite database with seeded data. It exercises each scenario's user path, **including failure paths**:
  - save, reload, and confirm the value persisted
  - send invalid input and confirm existing data survives
  - attempt a cross-tenant read and confirm it is denied
- It records evidence as `api-trace` (request/response pairs) and `screenshot` (headless browser) entries, linked to scenario IDs.
- **Rule (P15):** at G4, any scenario without executed evidence from this change's final build is shown as **UNVERIFIED**. It blocks acceptance unless the PM explicitly waives it with a reason, and the waiver counts in M1.

## 3. Handoff records are evidence to inspect, not proof

Every builder or validator run ends with a structured handoff (`templates/handoff.md`):
- work orders completed or unfinished
- **commands run, with exit codes**
- issues discovered, and assumptions made
- whether the assigned procedure was followed, and where it deviated
- **checks it could not run**, with the reason and what's needed to run them safely

The engine **never trusts the claims in a handoff**. It re-runs the deterministic gate itself and compares the results with the handoff. Any mismatch (a claimed pass that actually fails) is a `defect.caught` with `rootCause: build` plus a `handoff.mismatch` event, which also feeds the `task-compliance` scorer.

**After any corrective change, the full set of relevant acceptance checks re-runs.** Earlier successes are never carried forward. (P10 "locked" means a passed scenario must keep passing on every re-run. It does not mean the scenario is skipped.)

## 4. Route policy questions to the owner, not back to the builder

> Tasks that need a policy decision go back to their owner rather than being reassigned as implementation failures.

Each gate or reviewer failure is classified as `implementation` (loops back to the builder) or `decision-needed` (goes to the PM as a mini-gate on the card and does not consume a build loop). Examples of `decision-needed`: a rounding rule the spec doesn't define, a conflict between two territory contracts, a design decision that contradicts a G2 choice.

## 5. Parallelism rules

> Features run serially. Read-only research and review can run in parallel.

| Work | Parallel? |
|---|---|
| Council round 1, reviewers, trace scorers, research | **Yes** (read-only) |
| Work orders within a change | **Serial**, in dependency order |
| Child changes from planning | Serial by default. They may run in parallel only if their `allowed_paths` are disjoint **and** neither touches a shared interface (migrations, OpenAPI document, shared modules). The planner must declare this, and the engine checks it. |

## 6. Model per role, evaluated in that role

| Role | Want | Default |
|---|---|---|
| Orchestration-like seats (PM, planner, spec writer) | Broad planning and judgment | opus |
| Workers (builder) | Reliable, cost-efficient execution | sonnet, escalating to opus by complexity tier |
| Validators (validator, QA, reviewers, skeptic, scorers) | Thoroughness and skepticism | opus for skeptic and validator, sonnet for reviewers. Always a different model from the author (P8). |

The Default column is the design target. In K0 every role runs on opus, because all profiles are Opus-only (doc 05 §2, [DEFERRED](DEFERRED.md) §1). P8 is met by seat lineage, since builder and reviewer share one model.

Diagnostic DiagMtrc2 (autonomy by mode) reports M2f and M7b **per role and model**, so a model is judged in the role it plays.

## 7. Graduated autonomy (autonomy ladder)

> "Autonomy is a maturation process that is gradual." Expand autonomy "only when the workflow has evidence that its controls are working." (GitLab)

Autonomy is granted **per area**, where an area is a label or a Company OS domain such as `docs`, `chore`, `ui-copy`, `money`, or `tenancy`. The levels:

| Level | What the human does | Promotion criteria (over the last n ≥ 5 accepted changes in that area) |
|---|---|---|
| **L0 Supervised** | All gates G1–G4 | n/a (default) |
| **L1** | G2 is skipped on consensus | M7b escape rate = 0, M2f ≥ 60% |
| **L2** | G1 auto-approved when triage confidence is high, plus L1 | the above, and M9 rework ≤ 10% at 30 days |
| **L3** | G3 spec freeze is sampled at 30%, plus L2 | the above over n ≥ 10 changes. **Never available** for `money`, `tenancy` (P2), or the P23 labels. |

- G4 acceptance is never automatic, at any level (P5).
- **P23 labels are never eligible for autonomy relaxation**, the same as `money` and `tenancy`. No level skips the seat, reviewer, pack, or checks that `pii`, `security`, `ui`, `perf`, or `data-migration` require (doc 12 §9).
- **Canary and post-release assessment are never relaxed** for feature changes (P27). Autonomy may automate a canary widening at L2 and above, but never the assessment or G5.
- **Demotion is automatic:** an escaped defect or a revert in an area drops it one level.
- Levels are stored in `company-os/autonomy.md`, which is human-edited and versioned. The engine only *proposes* promotions, in the retro.

### 7.1 Digital twins: the human-side counterpart

The ladder above relaxes gates per **area**. Digital twins (doc 04 §3.1, doc 10 §2.2) are the counterpart per **person**: instead of skipping a gate, a twin would one day stand in for one person at one gate. K0 builds only the first rung.

| Rung | What the twin does | Status |
|---|---|---|
| Shadow | Predicts silently. Agreement is measured but not shown. | skipped: K0 shows suggestions from the start, because a suggestion never decides |
| **Suggest (K0)** | "We think <name>'s twin would say: …" in the gate brief. The human decides and the decision is recorded as theirs (P28). `twin.agreement` feeds DiagMtrc28. | in progress (K0 scope) |
| Delegate | The twin decides on a gate × label pair the person opted into, after enough agreement evidence | deferred (F19, [DEFERRED](DEFERRED.md) §6). Never for G4 Acceptance on `money`, `tenancy`, `pii`, or `security`, rejects, budget raises, or promoting a twin. |

Twins don't change the autonomy level of an area, and an area's level doesn't change what a twin may do. P5 still holds: G3 Spec freeze and G4 Acceptance always need a human.

## 8. Keep audit, telemetry, and traces distinct

> Audit events, telemetry, and session records answer different questions.

| Store | Answers | Content | Mutability |
|---|---|---|---|
| `work/<id>/audit.jsonl` | *Who decided what, when, under which policy?* | transitions, gate decisions, waivers, policy violations, autonomy level used | append-only, hash-chained (each line includes the previous line's hash) |
| `work/<id>/telemetry.jsonl` | *How is the factory performing?* | the doc 13 §4 events used for metrics | append-only. Records may be backfilled (e.g. `outcome`). |
| `work/<id>/traces/<call>.json` | *What exactly did the agent see and do?* | prompt hash, context file list, tool calls, output, and the handoff | write-once |

This splits the single `events.jsonl` from doc 03 §7 into three stores.

## 9. Test the factory itself

**Negative control tests** (engine test suite, Phase 1). Each one proves that a guardrail actually holds:
- The builder **cannot** write to `demo-app/legacy/` or to protected acceptance tests. The attempt is denied and logged.
- A seat **cannot** be run with a model that isn't in the profile's allowlist.
- A disallowed Bash command (for example `curl` to an arbitrary host, or `git push`) is blocked by the tool allowlist.
- An agent output that tries to set `state` is ignored (P1).
- A secret in a diff blocks the change (P6).

**Factory regression benchmark** (`bench/`). This is a small set of frozen past changes with planted defects: a rounding bug, a missing RLS policy, a vacuous test, a scope violation. Any tuning proposal from a retro, such as a seat prompt, template, or profile change, must **re-run the benchmark and catch at least as many planted defects** before it is merged. This follows Factory's advice to retest a revised procedure against the same acceptance conditions before giving it more authority. It also follows cbeeswax's 86-fixture benchmark.

## 10. Smaller notes
- **Signals become intents.** Besides `backlog/`, an `inbox/` folder of feedback and bug notes can be triaged into draft intents. A human still selects what to build.
- **Non-determinism.** The same prompt does not produce the same patch. Benchmarks and A/B comparisons report distributions over several runs, never single runs.
- **Pilot metrics** recommended by Factory are cycle time, review outcomes, and policy violations. These are already covered by M4, M2/M7a, and DiagMtrc9.

## 11. Non-functional checks in verify

The non-functional packs (doc 12 §9) add these deterministic checks to `verify`. Each returns a typed verdict, like the rest of the gate.

| Check | Label | How | Verdict on failure |
|---|---|---|---|
| Data-classification tags | `pii` | Every new column in a migration carries `-- class: pii\|sensitive\|internal\|public` | `policy.violation(privacy.classification)` |
| Dependency audit | `security` | `npm audit --omit=dev --audit-level=high` against the public registry, plus the secret scan (P6) | `policy.violation(security.audit)` |
| Token conformance | `ui` | No hard-coded colors outside the pinned design system's tokens, and brand overlays pass the override-only and AA contrast check. An axe check waits for a headless browser (Q-I4). | `policy.violation(accessibility.tokens)` or `policy.violation(accessibility.overlay)` |
| Load smoke | `perf` (auto when routes change) | A Node script with no dependencies drives each touched endpoint on a scratch database and measures p95 against the `nfr-baseline.md` budget **and** against base. More than 10% worse than base fails, like the P13 ratchet. | `policy.violation(performance.p95)` |
| Migration reversibility | `data-migration` (auto on any schema change) | Apply up → down → up on a scratch database. Each migration ships a down file or a tested restore. | `policy.violation(resilience.reversible)` |
| Flag registration | feature changes (P25) | New routes and UI sit behind a registered flag that has an owner and an expiry | `policy.violation(P25)` |

The perf smoke runs on a laptop, so its absolute numbers are indicative. The base comparison is what makes it a fair ratchet. It does not replace the production-size check the doc 15 §7 scenario motivates.
