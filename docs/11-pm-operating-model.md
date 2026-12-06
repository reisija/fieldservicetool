# 11. PM operating model: owning outcomes in a software factory

When coding and verification get fast, **slow or vague product thinking becomes the bottleneck**. The factory speeds up output, and the PM still owns the outcome. This doc describes how the POC keeps the PM's attention on the right things.

## 1. How the PM role shifts, and where the POC makes it concrete

| Shift | In the POC |
|---|---|
| **Context over tickets.** Vague requests make agents guess domain rules. | The intent template requires a problem, who is affected, evidence, constraints, and out of scope. Triage rejects thin intents back to draft. The Company OS supplies the domain rules (doc 10). |
| **Acceptance criteria as guardrails.** Define judgment criteria, evidence, and non-negotiables up front. | OpenSpec scenarios (WHEN/THEN), an **evidence requirement** for each scenario, and the readiness rubric. Non-negotiables live in `CONSTRAINTS.md` and the policy rules. |
| **Outcome over throughput.** | Every spec carries a success metric and its events. The post-release **learn** stage checks the metric and recommends continue, iterate, or cancel. Board metrics show outcomes, not PR counts. |
| **Continuous factory tuning.** Fix context and evals alongside features. | A **retro** step after each change produces *proposed* edits to Company OS, templates, seat prompts, or evals. They are reviewed like code. |

## 2. Friction points, and how each is countered

| Friction | Countermeasure |
|---|---|
| **Building the wrong thing fast.** Passing tests ≠ solving the problem. | G1 framing comes before any spend beyond triage. Customer evidence is required. The learn stage checks the outcome after release. |
| **Ambiguous specs.** Missing edge cases force agents to improvise. | The skeptic seat targets missing scenarios. The readiness verifier fails specs without edge cases. Builder questions are logged as **spec defects** and counted per change. |
| **Over-indexing on output.** PR volume masks weak discovery or UX. | The dashboard leads with outcome metrics and rework rate. Cost per *accepted* change is reported, not cost per PR. |
| **Evals approving useless output.** | A random-audit sample of reviewer passes. Defects that escaped a gate are logged against that gate, and the retro tightens it. |

## 3. Additions to the workflow (amends doc 04)

```mermaid
flowchart LR
    G4["G4_acceptance"] -- accept --> RETRO["retro"]
    RETRO --> REL["released"]
    REL -- "after observation window" --> LEARN["learn"]
    LEARN --> G5["G5_outcome"]
    G5 --> DONE["done"]
```

| State | Kind | What happens |
|---|---|---|
| `retro` | agent | Compares the forecast with actual cost, counts loops, gate catches, and spec defects (builder questions), and **proposes tuning edits** to company-os, templates, seats, or evals. The proposals become their own small changes, under the `fast` profile with `G3` and `G4` kept. |
| `released` | holding | The change is merged. Its events are emitted by the demo app. |
| `learn` | agent | After `profile.learn.windowDays`, the engine computes the **post-release assessment** (§3.1). The learn seat explains it in plain language and never changes a number. In the POC the data comes from the synthetic traffic generator (Q-D3), labelled synthetic. |
| `G5_outcome` | **gate** | The human decides **keep / iterate / roll back / cancel**, with reasons. Iterate creates a linked follow-up intent. Roll back turns the flag off and files a removal change. Cancel creates a removal intent. |

**Defaults (P27).** `learn.enabled` is true in `standard` and `thorough` and optional in `fast`. G5 is mandatory for feature changes. Bug fixes and chores may skip it with a written reason. The window comes from the profile (14 days in the POC). The north star looks at 30 days (doc 13 §1), so a profile may lengthen the window but never skip it for a feature change.

### 3.1 Post-release assessment (owner of the loop)

`templates/outcome-review.md`. **The engine computes the numbers, the learn seat explains them, and the human decides at G5.**

| Section | Content | Source |
|---|---|---|
| Success metric | Actual vs target for the spec's semantic metric ID | semantic layer (doc 17 §3), telemetry |
| Desired outcomes | For an intent with a `job`: each listed outcome from the job map (doc 10 §2.1), measured through its semantic metric ID. An outcome marked `metric: none yet` shows as "not measured", never as met. | job map, semantic layer, telemetry |
| Guardrails | The change's counter-metrics (doc 13) and the canary analysis record | canary record (doc 12 §10.2), telemetry |
| Adoption | Flag exposure (locations in each step) and usage events | flag registry, event taxonomy |
| Quality since release | Escaped defects and incidents attributed to the change | `defect.escaped`, doc 21 attribution |
| Cost | Actual vs forecast | ledger (M11, DiagMtrc5) |
| Qualitative feedback | Quotes and notes, each labelled by source. Synthetic feedback is labelled synthetic and never counted as evidence. | inbox, interviews |
| Experiment readout | If the intent had an experiment: the engine-computed readout (P26, `templates/experiment.md`) | doc 12 §10.3 |
| Decision | keep / iterate / roll back / cancel, with reasons | G5 |

**The outcome loop.** A job map's desired outcome is named in the intent (`desiredOutcomes[]`), framed by the PM and UX seats, carried into the spec's success metric as a semantic ID, released behind a flag, and measured here at G5. That closes the loop job → intent → spec → release → outcome. A G5 miss on an outcome is evidence against the job map's hypothesis and feeds a retro proposal to revise the map.

Where the outcome goes:
- **Scoring calibration.** Predicted impact vs the G5 outcome feeds DiagMtrc15 (doc 19 §8).
- **Retro tuning.** A miss becomes a retro proposal against the gate, template, or context that let it through (§1).
- **North star and O5.** A change counts toward the north star and the outcome-hit rate only after its assessment exists (P27, doc 13 §1).

## 4. Evidence requirements (part of acceptance)

Every OpenSpec scenario declares how it will be evidenced. G4 shows the evidence next to each scenario.

| Evidence type | Example |
|---|---|
| `test` | The named test file and case passes in the gate run |
| `parity` | Oracle fixture IDs matched |
| `api-trace` | A recorded request and response pair |
| `screenshot` | A UI state captured by the reviewer agent |
| `event` | The event was emitted with the required properties during the test run |
| `human` | A PM check that can't be automated, kept to a minimum |

## 5. Factory health metrics (the PM's dashboard)

> Exact definitions, formulas, events, and targets are in [doc 13](13-metrics.md). The table below is the PM-facing rationale only.

| Metric | Why it matters |
|---|---|
| **Human touches per outcome** (gate decisions + abstention answers + manual edits, per accepted change) | The AI-native unit of efficiency: fewer touches without more escaped defects means the factory is learning |
| Accepted changes per week, and **rework rate** (changes reopened or iterated) | Outcome-adjusted throughput |
| **Spec defect rate** (builder questions, G3 revisions per change) | Quality of product thinking: the real bottleneck |
| **Gate catch map** (which gate caught what) | Where the safety net works, and where it's thin |
| **Escaped defects** (found after G4) | How trustworthy the evals are |
| Cost per accepted change, and forecast accuracy | Budget predictability |
| Human wait time per gate | Whether the PM is the bottleneck |
| Success metrics hit at G5, and assessments completed within the window (DiagMtrc26) | Whether we built the right thing, and whether we checked |
