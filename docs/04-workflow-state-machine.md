# 04. Workflow state machine

## 1. States

| State | Kind | Board column | Owner |
|---|---|---|---|
| `draft` | human | Inbox | PM |
| `intake` | agent | Intake | triage seat |
| `G1_framing` | **gate** | Needs decision | human |
| `recover` | agent (optional; labels `legacy` or `data-migration`) | Planning | recovery seat (doc 12 §6), reviewed at G1-recover |
| `planning` | agent (optional) | Planning | planner seat |
| `council` | agent | Discussion | council seats |
| `G2_tradeoffs` | **gate** (skippable) | Needs decision | human |
| `spec` | agent loop with sub-steps **draft → clarify → design + work orders → validation contract → readiness** | Spec | spec writer, clarifier (skeptic brief, doc 16 §3), validator seat (doc 14 §1), readiness verifier |
| `G3_spec_freeze` | **gate** | Needs decision | human (approves spec, design, work orders, validation contract) |
| `build` | agent | Build | builder (one work order at a time) |
| `verify` | deterministic | Build | gate runner (code) |
| `review` | agent fan-out | Review | reviewers + **QA validator** (user paths, doc 14 §2) |
| `G4_acceptance` | **gate** | Needs decision | human |
| `retro` | agent | Done | retro seat (proposes factory-tuning changes, doc 11) |
| `merged` → `staging` → `R1_release` | Tier B only (doc 15 §4) | Released | CI, Argo CD, human/auto release gate |
| `released` | holding | Released | n/a. With `target: factory`, this means a new pinned release vN+1 (doc 18 §2). |
| `learn` | agent (default on in `standard` and `thorough`; always on for feature changes, P27) | Released | learn seat (explains the engine-computed post-release assessment, doc 11 §3) |
| `G5_outcome` | **gate** (mandatory for feature changes, P27) | Needs decision | human: keep / iterate / roll back / cancel |
| `done` | terminal | Done | n/a |
| `blocked` | holding | Blocked | human |
| `rejected` | terminal | Done (rejected) | n/a |

- **Non-functional checks run in `verify`.** The packs selected by labels (doc 12 §9) add deterministic checks to `verify`: classification tags, `npm audit`, token lint, the load smoke test, and migration up → down → up. No new state.
- **R1 ops readiness (Tier B).** Before R1 can approve, an ops-readiness checklist must pass: a runbook exists, alerts exist, rollback was tested, and a restore drill passed within the last 30 days (doc 15 §10). Any gap blocks R1, including an automated R1.
- **Canary before `released`.** In both tiers the release runs as a canary with automated analysis (doc 12 §10.2, P27). In Tier A, `retro → released` waits for the flag-based canary verdict.
- **Learn and G5 read the assessment.** `learn` runs after the profile's window and explains the post-release assessment (and any experiment readout) that the engine computed. G5 decides from it (doc 11 §3).

## 2. Transitions

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> intake : submit
    intake --> G1_framing : triage done
    G1_framing --> rejected : reject
    G1_framing --> intake : revise
    G1_framing --> recover : approve, if labels legacy or data-migration
    G1_framing --> planning : approve, if planning enabled
    G1_framing --> council : approve
    state "G1-recover" as G1_recover
    recover --> G1_recover
    G1_recover --> planning : approve, if planning enabled
    G1_recover --> council : approve
    state "child drafts" as children
    planning --> children : split
    planning --> council : single slice
    council --> G2_tradeoffs : open items or round cap
    council --> spec : consensus, G2 skippable
    G2_tradeoffs --> spec : decided

    state spec {
        state "draft" as spec_draft
        state "clarify (Q&A mini-gates)" as clarify
        state "design + work orders" as design_wo
        state "validation contract (must fail first)" as contract
        [*] --> spec_draft
        spec_draft --> clarify
        clarify --> design_wo
        design_wo --> contract
        contract --> readiness
        readiness --> spec_draft : fail ≤N, back to the failing sub-step
    }

    spec --> G3_spec_freeze : readiness pass
    G3_spec_freeze --> build : approve
    G3_spec_freeze --> spec : revise
    state "build (WO by WO)" as build
    state "review (+QA validator)" as review
    build --> verify
    verify --> review : pass
    verify --> build : fail ≤N
    review --> G4_acceptance : pass
    review --> build : blocking ≤N
    G4_acceptance --> retro : accept
    G4_acceptance --> build : reject to build
    G4_acceptance --> spec : reject to spec

    retro --> released : Tier A
    retro --> merged : Tier B
    merged --> staging
    staging --> R1_release
    R1_release --> released
    released --> learn : learn enabled
    released --> done : learn disabled
    learn --> G5_outcome
    G5_outcome --> done
    done --> [*]
    rejected --> [*]

    state "any agent state" as anyAgent
    state "mini-gate" as mini_gate
    anyAgent --> blocked : budget, loop cap, or error
    anyAgent --> mini_gate : decision-needed
    blocked --> anyAgent : resume or raise budget (previous state)
    blocked --> spec : respec (human, reason)
    mini_gate --> anyAgent : answered (previous state)
    blocked --> rejected : reject
```

| From | Event | To | Guard |
|---|---|---|---|
| draft | submit | intake | intent passes template validation |
| intake | triage done | G1_framing | always |
| G1_framing | approve | planning or council | `profile.planning.enabled` → planning |
| G1_framing | revise | intake | notes required |
| G1_framing | reject | rejected | n/a |
| planning | split | children in `draft`; parent → `blocked(waiting-children)` | planner returned more than one slice and the human confirmed at G1-split |
| planning | single slice | council | n/a |
| council | consensus | spec | `open[]` is empty and policy allows skipping G2 |
| council | open items or round cap | G2_tradeoffs | n/a |
| G2_tradeoffs | decided | spec | every open item resolved |
| spec | readiness pass | G3_spec_freeze | score ≥ `profile.qos.readinessThreshold` |
| spec | readiness fail | spec | `loops.spec < cap`, otherwise blocked |
| G3_spec_freeze | approve | build | n/a |
| G3_spec_freeze | revise | spec | n/a |
| build | builder done | verify | n/a |
| verify | all checks pass | review | n/a |
| verify | fail | build | `loops.build < cap`, otherwise blocked |
| review | no blocking findings | G4_acceptance | n/a |
| review | blocking findings | build | `loops.review < cap`, otherwise blocked |
| G4_acceptance | accept | retro | merges worktree, archives OpenSpec change, writes decision record |
| retro | proposals written | released | each tuning proposal becomes a linked `fast` change in `draft` |
| released | window elapsed | learn, or done | `profile.learn.enabled`. Feature changes always go to learn (P27). Bug fixes and chores may go to done with a written reason. |
| learn | metrics read | G5_outcome | n/a |
| G5_outcome | keep / iterate / cancel | done | iterate and cancel create a linked follow-up intent |
| G4_acceptance | reject | build or spec | the human picks which |
| * (agent) | budget threshold | blocked or degraded | per `profile.budget.onThreshold` |
| blocked | resume | previous state | the cause has been addressed |
| blocked | reject_to_spec (`respec`) | spec | a human, with a written reason, and only when the change was blocked from `build`, `verify` or `review`. The worktree is reset to the spec freeze, build feedback is dropped, and G3 must approve again. |

`blocked → spec` exists because a build can stall on a defect in the frozen spec or its locked tests, which no number of build loops can fix. A8 and A9 both hit this on 2026-12-07. Before it, the only exits were `resume` (another doomed loop) or `reject`, which loses the change.

### 2.1 Human commands outside gates (K0 CLI)

Gates are decided with `gate <id> <gate> <decision>` (§3). The commands below are the other things a human may do. All but `twins` need `--by "<name>"`, and the ones that relax a rule need a written `--reason`. Each is audited, and none lets an agent act.

| Command | What it does | Audit record |
|---|---|---|
| `budget <id> --max <usd> --reason "..."` | Raises the change's budget cap, up to the P4 hard ceiling. Then `resume`. Kept across the G1 profile re-snapshot. | `waiver` `budget-raise` (P14) |
| `loops <id> --kind spec\|build\|review --to <n> --reason "..."` | Raises one loop cap, never above the P3 hard maximum (spec 4, build 5, review 3). Then `resume`. | `waiver` `loop-cap-raise` |
| `amend <id> --path <file> --reason "..."` | Authorizes this change's builder to edit one protected or frozen acceptance test, as the reason says. Only this change's gate runs honour it (`protected-amendment` check). | `waiver` `protected-amendment` |
| `sync <id> [--keep-conflicts]` | Rebases the change's frozen base onto current main after G3, and refuses if a locked acceptance test changes. With `--keep-conflicts` (only in `build`), conflict markers are left for the builder and a PM note says to keep both sides. | `synced` |
| `respec <id> --reason "..."` | The `blocked → spec` transition above. | `transition` `reject_to_spec` |
| `note <id> --notes "..."`, `resume <id> [--notes "..."]` | Adds a PM note. Later seats treat PM notes as binding. | PM note in `pm-notes.json` |
| `twins <id>` | Re-runs the twin suggestions for the gate the change is waiting at and reprints the brief. Advice only (P28). | `twin.suggested` |
| `new <intent.md> --id <id>` | Creates a change under a chosen id, for example to recreate a change from a fixed intent after a G1 reject (`A2-jobs-invoices-r2`). | `created` |

## 3. Gates

Each gate has a number and a name. Use both at first mention ("G3 Spec freeze"). The CLI prints the name and accepts either form (`gate <id> G3 approve` or `gate <id> spec-freeze approve`).

| Gate | Name | CLI name | State | The human sees | Decides |
|---|---|---|---|---|---|
| **G1** | Framing | `framing` | `G1_framing` | Triage result, problem statement, labels, **cost forecast**, selected profile | approve / revise / reject. Can adjust the profile here. |
| **G2** | Trade-offs | `trade-offs` | `G2_tradeoffs` | Agreed items in two groups, **In the intent** and **Added by council** (each added item with its `costHint`), then one card per open item: options, which seat holds each, and the arguments | pick an option per item, or write a custom decision; trim added scope with `--notes` |
| **G3** | Spec freeze | `spec-freeze` | `G3_spec_freeze` | Readiness score, then **Contract risks (check first)** as bullets (the spec writer's `readiness.contractRisks`: API shape changes, frozen or protected test impact, cross-change conflicts, plus any `api-case` findings), then gaps as bullets, then the OpenSpec proposal, delta specs, design, tasks, events and metrics | approve / revise (with notes) |
| **G4** | Acceptance | `acceptance` | `G4_acceptance` | Scenario checklist, gate results, review findings, diff summary, cost actual vs forecast | accept / reject → build or spec |
| **G5** | Outcome | `outcome` | `G5_outcome` | Post-release assessment and any experiment readout (doc 11 §3.1) | keep / iterate / roll back / cancel |

Every decision is written to `gates/G<n>.json` and to the event log, together with the approver name and timestamp.

The G2 and G3 brief shapes come from two lost runs of A9: council seats grew the scope without saying so, and a contract risk (snake_case keys against A1's camelCase API and frozen route-coverage test) sat inside a long gaps paragraph and was approved. The CLI prints these briefs (`engine/cli.ts` `gateBrief`); council logs from before origin tagging print under "Agreed (origin not recorded)".

### 3.1 Gate owners and twin suggestions

**Gate owners (advisory routing).** The org chart (`company-os/org/people.json`, doc 10 §2.2) says who is asked at each gate. A person owns a gate for a change when their `owns.gates` includes it **and** either their `owns.targets` includes the change's target or their `owns.labels` intersects the change's labels. The gate brief lists the owners. K0 does not enforce this: any human may still decide. Enforced routing is deferred ([DEFERRED](DEFERRED.md)).

**Twin suggestions.** When a change enters a gate, the engine looks at each owner:

| Owner | What the brief shows | Cost |
|---|---|---|
| Twin consent and at least 1 past gate decision | "We think <name>'s twin would say: <decision> (confidence x) — <rationale>", with the cited past decisions | One `twin` seat call (Opus, no tools), about $0.1–0.5 |
| Twin consent, no past decisions | "twin: no history yet" | none |
| No twin consent | "twin: <name>: no twin (no consent)" | none |

The twin seat reads only that person's past gate decisions (decision, notes, G2 choices) from `work/*/gates/` and their PM notes (`work/*/pm-notes.json`). It returns a predicted decision, a rationale, a confidence from 0 to 1, and the past decisions it cites. The output is stored as `work/<id>/twins/<gate>-<n>.json`, audited as `twin.suggested`, and emitted as telemetry `twin.suggested`. After the human decides, the engine emits `twin.agreement` `{person, predicted, actual, matched}`, which feeds DiagMtrc28 (doc 13 §3). A twin failure or a budget shortage never blocks the change: the suggestion is skipped with a note in the brief. Twins advise and never decide (P28). The profile switch is `twins.enabled` (doc 05).

## 4. Policy rules (non-overridable)

These rules are enforced by the engine. Profiles cannot relax them, and agent output cannot change them.

| Rule | Effect |
|---|---|
| P1 Agents never transition state | Stage handlers return artifacts. Only the engine applies transitions. |
| P2 `money` or `tenancy` label | G2, G3, and G4 are mandatory. The money-correctness reviewer (for `money`) and the tenancy reviewer (for `tenancy`) are mandatory. The parity and tenant-leak gates are mandatory. |
| P3 Loop caps | The values come from the profile, but have hard maximums: spec ≤ 4, build ≤ 5, review ≤ 3. |
| P4 Budget hard ceiling | `profile.budget.maxUsd × 1.25`, beyond which the change always goes to `blocked` |
| P5 G3 and G4 can never be auto-approved | Even in the `fast` profile |
| P6 Secret scan failure | Always `blocked`. No retry. |
| P7 Random audit | 20% of changes that would skip G2 are forced through it |
| P8 Segregation of duties | A reviewer or verifier must not use the same model *and* seat lineage as the author of the artifact it checks. The builder is never its own reviewer. If routing would violate this, the reviewer moves up or down one tier. |
| P9 Oracle blindness | The builder can't read `demo-app/legacy/` (the parity oracle) and can't edit protected tests. On failure, the parity gate reports *which* fixture failed and a typed verdict (`mismatch-rounding`, `mismatch-sign`, `missing-line`, `extra-line`), never the expected value. Corrections have to come from the spec and domain rules, not from copying the answer. |
| P10 Lock what passed | Scenarios that passed the gate in an earlier loop are locked. A later loop that breaks them fails immediately with `regression`. Tests linked to locked scenarios become protected paths for the rest of the change. |
| P11 Abstain, don't guess | Every agent schema includes `abstain: {reason, question}`. An abstention becomes a question to the PM (a mini-gate shown on the card) and is counted as a spec defect. It does not count as a failed loop. |
| P12 Attempt history | Each retry gets the history of prior attempts and their verdicts, and is told not to repeat a failed approach. A repeated identical diff is detected (by hash) and goes to `blocked`. |
| P13 Code-health ratchet | The verify stage compares lint warnings, type errors, duplication %, and max cyclomatic complexity against the base commit. Any regression fails with `health-regression`, and the builder must leave code health equal or better. |
| P14 Budget exhaustion is a signal | When a work order exhausts its iteration or USD budget, the change goes to `blocked`, with reason `budget-exhausted` and a prompt to **simplify the spec or code**. "Raise budget" is still possible but needs a written reason, and it is counted in M1. |
| P15 Unexercised = unverified | At G4, a scenario without executed evidence from the final build shows as UNVERIFIED and blocks acceptance unless the PM waives it with a reason (doc 14 §2) |
| P16 Validation contract first | Acceptance checks are written by the validator seat from scenarios, must fail before the build (not `vacuous`), are approved at G3, and are protected after that (doc 14 §1) |
| P17 Handoffs are re-verified | The engine re-runs every check a handoff claims. A mismatch is a defect (doc 14 §3). |
| P18 Kernel changes | Paths under the factory kernel (doc 18 §3) require: the `thorough` profile, mandatory G2/G3/G4, the benchmark plus negative controls, a second G4 approval, permanent autonomy L0, and no editing of `bench/` and policy code in the same change. The factory runs from a pinned release, never from the worktree it modifies. |
| P19 Scores are computed | Agents only propose scoring inputs, with evidence. A human confirms them, and the engine computes the score from the versioned model formula (doc 19). Hard constraints (dependencies, policy labels, WIP) always override scores. |
| P20 Hierarchy integrity | No orphans: task → story → feature → epic → theme. Bugs link to a parent and to the originating change if known. A gap blocks G3 (doc 20 §5). |
| P21 Human-approved mitigation | Mutating actions on staging, prod, or the active factory release need incident commander approval, except pre-approved `auto: true` runbook steps (doc 21 §5) |
| P22 Freeze | An open SEV1/SEV2 in an area, or an exhausted error budget, freezes releases there except linked fixes (doc 21 §6) |
| P23 Non-functional labels | `pii`, `security`, `ui`, `perf`, and `data-migration` make their council seat, mandatory reviewer, policy pack, and deterministic checks mandatory (doc 12 §9). Profiles can't relax them, the same as P2 for `money` and `tenancy`. The engine adds `perf` and `data-migration` itself when work orders touch routes or migrations. |
| P24 NFR targets required | Readiness fails when a spec lacks NFR targets, written as testable scenarios, for the categories its labels and `company-os/nfr-baseline.md` require. The label-required design.md sections (Data inventory, Threat model, UX states, Rollback plan) are blocking in the same way (doc 12 §9). |
| P25 Flag discipline | Every feature change ships behind a registered flag with an owner and an expiry. Each prod enablement step needs approval under P21. A flag past its expiry, or at 100% longer than `release.flagMaxAgeDays`, creates a `fast` cleanup change (doc 12 §10.1). |
| P26 Pre-registered experiments | An experiment's primary metric, guardrails, and sample size are fixed at G3. The engine computes the readout statistics, as it computes scores under P19. Agents never compute or report significance. Changing the metric after G3 requires a new pre-registration (doc 12 §10.3). |
| P27 Release by canary, judge by outcome | Every feature change is released through a canary with automated analysis (doc 12 §10.2) and gets a post-release assessment at G5 within its learn window (doc 11 §3). Profiles may lengthen the window but can't skip either for feature changes. A change counts toward the north star and O5 only after its assessment exists. |
| P28 Twins advise, never decide | A digital twin's output (§3.1) is only a suggestion shown in the gate brief. The engine refuses a gate decision whose approver is a twin (an approver starting with `twin:`) or whose actor is not human, and always records the human decision as the human's. Twin delegation is out of scope ([DEFERRED](DEFERRED.md), F19). |

## 5. Timeouts and SLAs (optional)

Each state may have `slaMinutes` in the profile. When a state exceeds its SLA, the engine emits `sla.breached` and the card is highlighted. The engine never auto-transitions on an SLA breach.
