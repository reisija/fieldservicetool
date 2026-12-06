# 13. Metrics catalog (single source of truth)

All metric definitions live here. Other docs refer to these IDs instead of redefining them.

## Rules
1. **Few and exact.** Core metrics are M1–M12, plus four variants (M2f, M7a/b, M11w). Everything else is diagnostic. A metric that isn't computable from the event log is not a core metric.
2. **Every metric is computed from events** (§4), never self-reported.
3. **Every core metric has a counter-metric.** Improving one at the expense of its pair doesn't count. This is how we avoid "shipping slop faster."
4. **Unit of value = an accepted change** (one that reached `G4_acceptance → accept`). We never count PRs, lines of code, or tool usage as value.
5. **POC honesty:** there is no production environment. "Release" means merge to `main` at G4 accept. Production metrics (MTTR, customer-reported bugs) are defined but marked *not measured in the POC*.

## 0. Metric hierarchy: primary objective plus subordinate constraints

Agents optimize literally and quickly, so a single success metric gets gamed (Goodhart's law). Typical gaming looks like duplicated code, weakened tests, broad try/catch blocks, needless abstractions, and brute-force retries. Following prompt2bot's "subordinate metrics" idea, the factory has:

| Level | What it is | Enforced how |
|---|---|---|
| **Primary objective** | An accepted change that meets its spec scenarios (the north star, §1) | G4 plus the evidence for each scenario |
| **Subordinate constraints** (*how* it may be achieved) | **Code-health ratchet**: lint, type, duplication, and complexity can't get worse (P13). **Net-LOC discipline**: growth beyond the work order's expected size is flagged (DiagMtrc3). **Test integrity**: no deleted, skipped, or weakened assertions in protected tests (P10). **Agent budget**: tokens, USD, and iterations per work order (P4, P14). | **Mechanically, in the deterministic gate.** Never by subjective review alone. |
| **Core metrics** (§2) | Observe whether the system works | The event log |
| **Diagnostics** (§3) | Explain why a core metric moved | The event log and git |

> "An agent budget turns infinite brute-force thrashing into a clear stop signal." Budget exhaustion is **diagnostic information**. It usually means the spec is unclear or the code is too complex. It routes the change to the PM to simplify the spec or code, not to an automatic retry (P14).

## 1. North star

**Accepted changes per week, within guardrails.** An accepted change counts only if, 30 days later, it has no revert or hotfix (M9) and no escaped defect (M7b) attributed to it. Before 30 days have passed, it counts as *provisional*. A feature change counts only after its post-release assessment exists (P27, doc 11 §3.1).

## 2. Core metrics

| ID | Metric | Formula (over a window or a set of changes) | Source events | Unit | POC target | Counter-metric |
|---|---|---|---|---|---|---|
| **Autonomy** |
| M1 | **Unplanned human touches per accepted change** | (`abstain.answered` + `gate.decided` where decision ∈ {revise, reject} + `action.manual` (rerun, resume, raise-budget) + `edit.manual`) ÷ accepted changes. Mandatory approve decisions at G1, G3, and G4 are *planned* and excluded. | gate.decided, abstain.answered, action.manual, edit.manual | touches / change | ≤ 3 | M7b escape rate |
| M2 | **Acceptance rate** | accepted ÷ (accepted + rejected) among changes with a **final** decision. Pending and blocked changes are reported separately as counts. | gate.decided (G4, G1 reject) | % (+ pending count) | ≥ 70% | M9 rework, DiagMtrc25 canary rollback rate |
| M2f | **First-pass acceptance rate** | changes accepted at G4 with zero `reject-to-build` or `reject-to-spec` ÷ changes that reached G4 | gate.decided (G4) | % | ≥ 60% | M7b |
| M3 | **Discard ratio** | Σ lines added in build attempts that were not the final accepted attempt ÷ Σ lines added in all build attempts | build.attempt.completed (diff stats, `final` flag set at accept) | % | ≤ 40% | M2 |
| **Flow** |
| M4 | **Lead time** | `gate.decided(G4, accept).ts − change.transitioned(draft→intake).ts`, reported as p50 and p90 | change.transitioned, gate.decided | hours | p50 ≤ 8 h | M9 rework |
| M5 | **Human wait share** | Σ time in gate states (G1–G5, abstention mini-gates) ÷ lead time | change.transitioned | % | report only | M4 |
| M6 | **Change failure rate** | released changes followed within 30 days by a linked change of type `revert` or `hotfix` ÷ released changes | change.created (linkType = fixes) | % | ≤ 10% | M2 |
| **Quality and verification** |
| M7a | **Gate catch distribution** | count of `defect.caught`, grouped by gate (`readiness`, `verify:tests`, `verify:parity`, `verify:tenancy`, `verify:policy`, `review:<seat>`, `G3`, `G4`), per accepted change | defect.caught | count, by gate | report only (shows where the safety net works) | n/a |
| M7b | **Escape rate** | `defect.escaped` ÷ (`defect.caught` + `defect.escaped`) for the same set of changes | defect.caught, defect.escaped | % | ≤ 5% | M1 |
| M8 | **Spec defect rate** | (`abstain.raised` from build or review + G3 `revise` + `defect.caught` where rootCause = `spec`) ÷ accepted change | abstain.raised, gate.decided, defect.caught | defects / change | ≤ 2 | M4 |
| M9 | **30-day rework rate** | lines from accepted changes that are reverted, or rewritten by ≥50% (by `git blame`), within 30 days of release ÷ lines released | git analysis job → rework.measured | % | ≤ 15% | M4 |
| M10 | **Traceability coverage** | merged commits linked to a work order that traces to a requirement and an intent ÷ merged commits in `demo-app/` | traceability matrix job | % | 100% | n/a |
| **Cost** |
| M11 | **Cost per accepted change** | Σ `agent.call.completed.usd` over the change and its retries **+** (human minutes from M12 × configurable rate, reported separately) | agent.call.completed, gate.viewed / gate.decided | USD (+ human min) | ≤ $15 (thorough), ≤ $8 (standard) | M7b |
| M11w | **Waste ratio** | USD on calls whose output was discarded (failed build attempts, rejected or abandoned changes, superseded council rounds) ÷ total USD | agent.call.completed (`outcome` ∈ {used, discarded}) | % | ≤ 35% | M2 |
| **Human effort** |
| M12 | **Human minutes per accepted change, by activity** | Σ (`gate.decided.ts − gate.viewed.ts`), capped at 30 min per view, split by activity: framing (G1), deciding trade-offs (G2), spec review (G3), acceptance (G4), answering abstentions, tuning (retro proposals) | gate.viewed, gate.decided, abstain.* | min / change | report only | M7b |

Forecast accuracy, `|actual − forecast| ÷ forecast` from doc 05 §4, is a diagnostic metric (DiagMtrc5), not a core metric.

## 3. Diagnostic metrics (not targets; look at them when a core metric moves)

| ID | Metric | Formula | Use when |
|---|---|---|---|
| DiagMtrc1 | Loops per stage | mean of `loops.spec`, `loops.build`, `loops.review` per change | M4 or M11 rises |
| DiagMtrc2 | Autonomy by mode | M1 and M2 split by profile (fast, standard, thorough) and by seat model | Choosing default profiles |
| DiagMtrc3 | Net lines per accepted scenario | net lines added ÷ scenarios accepted | Bloat suspected |
| DiagMtrc4 | Duplication and complexity delta | jscpd duplication % and cyclomatic complexity, before vs after the change | Bloat suspected |
| DiagMtrc5 | Forecast accuracy | `|actual − forecast| ÷ forecast` per change | Budgets are frequently hit |
| DiagMtrc6 | Council efficiency | open items after round 1 vs at G2, and cost per resolved item | Tuning `council.maxRounds` |
| DiagMtrc7 | Trace-scorer pass rates | per scorer, % of sampled traces classified `pass` (§6) | A model, seat prompt, template, or Company OS change. Read as a **trend**, never as a gate. |
| DiagMtrc8 | Gate latency | p50 time from `gate.opened` to `gate.decided` | M5 is high |
| DiagMtrc9 | Policy coverage | applicable rules checked ÷ applicable rules, per pack (doc 12 §4) | Adding a pack |
| DiagMtrc10 | Test coverage | line and branch coverage of `demo-app/`, plus scenario coverage (scenarios with passing evidence ÷ scenarios) | A coverage dip after a change |
| DiagMtrc22 | Flag debt | flags past expiry, plus flags at 100% longer than `release.flagMaxAgeDays` (count) | Cleanup changes pile up (doc 12 §10.1) |
| DiagMtrc23 | Experiment win rate | experiments whose primary metric beat control at the pre-registered alpha ÷ experiments read out | Judging hypothesis quality, read with O5 |
| DiagMtrc24 | Experiments stopped early | experiments ended before their pre-registered horizon without a configured sequential method ÷ experiments started | Should be 0 (P26) |
| DiagMtrc25 | Canary rollback rate | releases rolled back at a canary step ÷ releases | M2 rises. High acceptance with frequent canary rollbacks means G4 is too lenient. |
| DiagMtrc26 | Outcome assessment completion | released feature changes with a post-release assessment inside their learn window ÷ released feature changes | The north star or O5 looks too good (P27) |
| DiagMtrc27 | Release to G5 decision | p50/p90 time from `released` to `gate.decided(G5)` | Assessments lag the window |
| DiagMtrc28 | Twin agreement rate | gate decisions where the twin's predicted decision matched the human's ÷ gate decisions with a twin suggestion, per person and per gate × label pair (from `twin.agreement`, doc 04 §3.1) | Judging whether a twin is useful. It is the evidence any future delegation would need (F19). Synthetic people never count. |

### Six Sigma-style diagnostics DiagMtrc19–DiagMtrc21 (DPMO per scenario, first-time yield, rolled throughput yield) are defined in doc 22 §6. Scoring diagnostics DiagMtrc14–DiagMtrc18 are in doc 19 §8.

### Incident metrics I1–I8 (MTTA, MTTM, MTTR, incidents by severity and target, attribution, repeat rate, postmortem action completion, error budget burn) are defined in doc 21 §8

### Production metrics (O1–O5): measured only with delivery Tier B (doc 15), otherwise defined but not measured
| ID | Metric | Definition |
|---|---|---|
| O1 | Deployment frequency | production deploys ÷ week |
| O2 | Lead time for changes (DORA) | commit → running in production, p50 |
| O3 | MTTR | incident opened → service restored, p50 |
| O4 | Customer-reported defects | defects reported by customers in the window, attributed to changes |
| O5 | Outcome hit rate | changes whose success metric met its target at G5 ÷ changes evaluated. Only changes with a post-release assessment count (P27). |

## 4. Required events (the instrumentation contract)

Common properties on every event: `ts`, `change_id`, `parent_id?`, `profile`, `labels[]`, `state`, `actor` (`engine` | `seat:<name>@<model>` | `human:<name>`).

| Event | Additional properties | Emitted by |
|---|---|---|
| `change.created` | template@version, linkType? (`fixes`, `iterates`, `tunes`, `child`), linkedTo? | engine |
| `change.transitioned` | from, to, reason | engine |
| `gate.opened` | gate | engine |
| `gate.viewed` | gate, viewer | control plane UI |
| `gate.decided` | gate, decision, approver, choices? | engine (from UI) |
| `agent.call.completed` | seat, model, stage, tokens_in, tokens_out, usd, ms, exit, outcome (`used` \| `discarded`, set later), prompt_hash | agent runner |
| `build.attempt.completed` | work_order, attempt, files, lines_added, lines_removed, diff_hash, final (set at accept) | engine |
| `defect.caught` | gate, severity, rootCause (`spec` \| `build` \| `context` \| `policy`), scenario?, work_order? | gate runner, reviewers, G3/G4 |
| `defect.escaped` | found_in (`learn` \| `later-change` \| `manual`), originating_change | engine / human |
| `abstain.raised` / `abstain.answered` | seat, question / answer | engine |
| `action.manual` | action (`rerun` \| `resume` \| `raise-budget`) | control plane |
| `edit.manual` | files | git hook on the worktree (should be ~0) |
| `budget.threshold`, `budget.degraded`, `loop.capped`, `sla.breached`, `policy.violation` | details | engine |
| `rework.measured` | change_id, lines_reworked, lines_released, window_days | nightly git analysis job |
| `twin.suggested` | gate, person, predicted, confidence, cited[] | engine |
| `twin.agreement` | gate, person, predicted, actual, matched | engine, after `gate.decided` |
| `flag.changed`, `canary.step.completed`, `assessment.completed`, `experiment.readout` | flag key and step; step, metrics, verdict; decision inputs; test, effect, p-value, horizon reached (doc 12 §10, doc 11 §3.1) | engine |

`outcome = discarded` is backfilled when an attempt is superseded or a change is rejected. This makes M3 and M11w exact rather than estimated.

## 5a. Reporting rules (from GitLab's guidance)
1. **Define the unit and its boundaries.** A unit is one change. It starts at `draft→intake` and ends at a final G4 decision or G1 reject. Reopened work is linked with `linkType: iterates` and counts toward rework, not as a new success.
2. **Capture every attempt.** Retries link to the original change, and rejected and pending work stays in the denominators where it belongs.
3. **Raw counts next to rates.** Every percentage is shown with its n, for example "M2 = 67% (4/6, 2 pending)."
4. **Percentiles, not averages,** for time and cost (p50 and p90), so long tails stay visible.
5. **Segment like with like.** Report by type, profile, labels, and complexity. Never compare a `fast` chore with a `thorough` money change.
6. **Baseline first.** The first 3 accepted changes form the baseline. Targets in §2 are provisional until a baseline exists.
7. **Version the definitions.** This doc carries a `metrics-version`. A definition change starts a new series, and the dashboard marks the break.
8. **No composite score.** Metrics are read together, each one next to its counter-metric.
9. **Acceptance ≠ impact.** M2 shows the work met a bar. Impact is O5 (outcome hit rate at G5).
10. **Correlation ≠ causation.** A before/after move after a tuning change is a hypothesis for the retro, not proof.

## 5b. Diagnostic playbook (if X, look at Y)

| Signal | Likely cause | Look at |
|---|---|---|
| M4 lead time ↑, agent time flat | Human queues | M5, DiagMtrc8 gate latency, the Slack adapter (later) |
| M2 acceptance ↑ **and** M9 rework ↑ | Acceptance criteria too weak | The readiness rubric, the evidence requirements, M7b |
| M11 USD ↓ **and** M12 human minutes ↑ | Cost shifted to humans | Combined cost (M11 including human minutes), the degrade ladder |
| M1 touches ↓ **and** M7b escapes ↑ | Gates are too permissive | M7a catch map, P7 audit sample |
| Budget exhaustion on a work order | Unclear spec or complex code (P14) | M8 spec defects, DiagMtrc1 loops, DiagMtrc4 complexity |
| DiagMtrc3 net lines ↑ with flat scenarios | Bloat or reinvented primitives | The P13 ratchet, DiagMtrc4, the `efficiency` scorer |
| M3 discard ↑ | Builder thrashing | P12 attempt history, work-order size |

## 6. Trace scorers (LLM-as-a-judge, following Warp)

Every agent call stores a **trace**: prompt hash, context files, tool calls, output, and verdicts. Scorers grade *samples* of stored traces after the fact.

| Scorer | Question (single dimension) | Applies to |
|---|---|---|
| `task-compliance` | Did the output do what the work order or seat brief asked, and nothing else? | builder, spec writer, seats |
| `efficiency` | Did it do unnecessary work: extra files, needless abstractions, re-reading the vault? | builder |
| `verbosity` | Was the token use appropriate for the task? | all seats |
| `quality` | Does it follow conventions and existing primitives (Company OS, repo patterns)? | builder |
| `redundant-tests` (custom) | Do new tests duplicate existing ones, or assert nothing meaningful? | builder |
| `seat-discipline` (custom) | Did a council seat stay in its own lens and give concrete, testable requirements? | council seats |
| `domain-rules` (custom) | Does the output contradict `company-os/domain/rules/*`? | spec writer, builder |

- **Format:** each scorer is a prompt plus classification instructions plus a judge model. It returns a categorical result (`pass` \| `fail` \| `n/a`) with a one-line reason. It does not return a numeric score.
- **Judge model:** must differ from the author's model (P8).
- **Sampling:** a percentage of traces (default 20% in the POC, given its small volume), plus 100% of traces for changes labelled `money`. Budget about 3–5% of factory token spend.
- **Use:** pass-rate trends per scorer (DiagMtrc7) are compared across model, prompt, template, and Company OS versions. The retro reads batches of failing traces and proposes tuning changes. **Scorers never block a change.** Blocking is the job of the deterministic gate.
- **Judge the judge:** the scorer's run is itself a trace, and its reasoning is inspectable. Each week, the PM labels about 10 sampled traces, and the human–judge agreement is reported. A scorer below 80% agreement is retuned before its trend is trusted.

## 7. Where metrics are shown
- **Card** on the board: M11 (spent vs budget), loops (DiagMtrc1), and touches so far (M1).
- **Change detail**: all metrics for that change, M7a as a per-gate strip, and M12 by activity.
- **Factory dashboard**: the north star and M1–M12 across the window, each shown next to its counter-metric, with trend lines and filters by profile and label.
- **Export**: `GET /api/metrics?window=…` returns JSON, so the results can be attached to the submission.
