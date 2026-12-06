# 19. Work scoring: pluggable sizing and prioritization

Prioritization and sizing are **configuration, not code**. Each one is a versioned *scoring model* file. A backlog picks a model, an intent can override it, and switching models re-ranks the backlog without any engine change. Every ranking records which `model@version` produced it.

## 1. Concepts

| Concept | Meaning |
|---|---|
| **Sizing model** | How big a change is: t-shirt, Fibonacci points, work-order hours, or AI cost forecast. It feeds the effort-type inputs. |
| **Prioritization model** | How valuable or urgent a change is relative to its size. The result is a **score** (numeric), a **class** (categorical), or both. |
| **Input** | One named factor, such as Reach, Impact, or Time Criticality. Each has a scale, a source, and evidence. |
| **Ranking policy** | How scores and classes become an order, combined with hard constraints: dependencies, WIP limits, target alternation (doc 18), and policy labels |
| **Scoring card** | Per-change record of input values, who proposed them, evidence, confirmation, and the computed result (`templates/scoring-card.md`) |

**P19 (scores are computed, not asserted).**
- Agents (the estimator seat, triage) may only **propose input values**, each with evidence and a confidence.
- A human confirms or edits the inputs, at G1 or in the backlog view.
- The engine computes the score from the model's formula. No agent output is ever taken as the score itself.

## 2. Model file format (`scoring/models/<id>.md`, frontmatter + explanation)

```yaml
id: rice
version: 1
kind: prioritization            # prioritization | sizing
output: score                   # score | class | class+score
inputs:
  - key: reach
    label: Reach (locations affected per quarter)
    scale: { type: number, min: 0 }
    source: [semantic, human]   # semantic layer can pre-fill, e.g. count(franchisee where …)
  - key: impact
    scale: { type: enum, values: { massive: 3, high: 2, medium: 1, low: 0.5, minimal: 0.25 } }
    source: [seat:estimator, human]
  - key: confidence
    scale: { type: enum, values: { high: 1.0, medium: 0.8, low: 0.5 } }
    source: [seat:estimator, human]
  - key: effort
    scale: { type: number, min: 0.1 }
    source: [sizing]            # taken from the active sizing model
formula: "reach * impact * confidence / effort"
higherIsBetter: true
tieBreakers: [confidence, -effort]
explain: "RICE favours broad, well-evidenced, cheap work."
```

- **Formula language**: a safe arithmetic expression subset (`+ - * / ^ min max avg round`, input keys, constants). It is parsed, never passed to `eval`, so a model file can't run code.
- **Categorical models** define `classes` and a `classify` rule table instead of a formula.
- **`enabled`** (default true) and **`disabledReason`**: a disabled model is listed in the registry but can't rank a backlog or fill a scoring card (§3.1).
- **Composite models** chain other models: `class` from one model, then `score` within each class from another (§5).
- Model files are versioned like templates (doc 06 §4), and edits create `@n+1`.

## 3. Built-in prioritization models

| Model | Inputs (scale) | Formula or rule | Best for | Notes in this factory |
|---|---|---|---|---|
| **ICE** | Impact, Confidence, Ease (1–10) | `impact * confidence * ease` (or `avg`, configurable) | Fast triage, experiments | Ease comes from sizing (inverted). Confidence is capped by the evidence count (§6). |
| **RICE** | Reach (count), Impact (0.25–3), Confidence (50–100%), Effort (size units) | `reach * impact * confidence / effort` | Data rigor across many requests | Reach is pre-filled from the semantic layer, e.g. locations or franchisees affected |
| **PIE** | Potential, Importance, Ease (1–10) | `(potential + importance + ease) / 3` | Improving existing flows (conversion, UX) | Potential uses analytics baselines when available |
| **WSJF** (SAFe) | User-business value, Time criticality, Risk reduction / opportunity enablement, Job size (Fibonacci) | `(ubv + tc + rr_oe) / job_size` | Flow economics and cost of delay. Platform and rewrite work. | The **default for `target: factory`**, because factory capabilities are mostly enablers (high RR/OE) |
| **MoSCoW** | Class: Must / Should / Could / Won't (this time) | Categorical, ordered by class | Clear scope for a release or milestone | Usually composite: MoSCoW class first, then RICE or WSJF within each class |
| **Kano** | Functional and dysfunctional answers (like it / expect it / neutral / tolerate / dislike) | The Kano evaluation table gives Must-be, Performance, Attractive, Indifferent, Reverse, Questionable | Customer satisfaction and delight | Answers come from interviews (`company-os/customers/interviews`). Synthetic-persona answers are allowed only when labelled `hypothesis`, and they cap confidence. |
| **Cost of Delay / CD3** | CoD per week, Duration | `cod / duration` | When the cost of waiting is quantifiable (e.g. royalty leakage) | Uses semantic metrics, e.g. `m.royalty_base` leakage |
| **Opportunity Score** (Ulwick ODI) | Importance and Satisfaction of one desired outcome (0–10, from a survey) | `importance + max(importance − satisfaction, 0)` | Finding under-served outcomes in a job map (doc 10 §2.1) | **Registered, disabled** until a real survey data source exists (§3.1) |
| **Value vs Effort** | Value, Effort (1–5) | Quadrant classes: quick win, big bet, fill-in, money pit | Workshops and quick sorting | n/a |
| **Weighted scoring** (custom) | Any N criteria, with weights | `Σ wᵢ·xᵢ` | Org-specific criteria (e.g. franchisor vs franchisee value, compliance) | Template for custom models |

### Kano rule table (configurable)

| Functional \ Dysfunctional | Like | Expect | Neutral | Tolerate | Dislike |
|---|---|---|---|---|---|
| **Like** | Q | A | A | A | P |
| **Expect** | R | I | I | I | M |
| **Neutral** | R | I | I | I | M |
| **Tolerate** | R | I | I | I | M |
| **Dislike** | R | R | R | R | Q |

M = must-be, P = performance, A = attractive, I = indifferent, R = reverse, Q = questionable. The class is the majority vote across respondents. The default ranking policy orders the classes as: unmet M → P → A → I, with R excluded.

### 3.1 Opportunity Score (registered, disabled)

The Opportunity Score ranks the desired outcomes of a job map (doc 10 §2.1) by how important and how badly served they are. It is registered so job maps and intents can name it, but it is **disabled**.

```yaml
id: opportunity-score
version: 1
kind: prioritization
output: score
enabled: false
disabledReason: >
  No real survey data source exists. Importance and satisfaction must come from
  customers rating each desired outcome. P19 allows only human-confirmed inputs,
  and synthetic personas can't supply them.
inputs:
  - key: importance        # share of respondents rating the outcome 4–5 of 5, scaled to 0–10
    scale: { type: number, min: 0, max: 10 }
    source: [survey]
  - key: satisfaction      # same scaling, for how well today's solution serves it
    scale: { type: number, min: 0, max: 10 }
    source: [survey]
formula: "importance + max(importance - satisfaction, 0)"
higherIsBetter: true
explain: "Under-served outcomes (high importance, low satisfaction) score highest. Above 10 is an opportunity; above 15 is extreme."
```

- **Why disabled.** P19 says the engine computes scores only from inputs a human has confirmed. Here the inputs are customer ratings, so a PM confirming a guess wouldn't make it real. The estimator seat can't propose these inputs, and `hypothesis` sources (synthetic personas) are rejected outright rather than capped at `low` confidence.
- **Enable when** a survey source is connected (a `survey` adapter or an imported results file with respondent counts), and each outcome has at least one confirmed importance and satisfaction pair. Enabling it is a change to this model file (`enabled: true`, `@2`). The trigger is tracked in [DEFERRED](DEFERRED.md).
- **Until then** job-map outcomes are listed unranked, and intents pick them by PM judgment, recorded at G1.

## 4. Sizing models (feed effort, ease, and job-size inputs)

| Sizing model | Unit | Source | Maps to |
|---|---|---|---|
| **T-shirt** | XS–XL | estimator seat proposes, human confirms | effort, ease, job size via a mapping table |
| **Fibonacci points** | 1, 2, 3, 5, 8, 13, 21 | same | job size (WSJF) |
| **Work-order hours** | Σ work-order S/M estimates (doc 16 §5) | spec writer, *after* the spec | effort (more accurate, but only available later) |
| **AI cost forecast** | USD + human minutes + lead time | engine forecast (doc 05 §4) | effort |
| **Person-weeks / person-months** | Human-equivalent person-weeks (calendar time for one person) | estimator proposes, human confirms. After the first changes, it is derived from actuals (lead time × human minutes share). | RICE effort, capacity planning, stakeholder communication |
| **Shape Up appetite** | `small-batch` (≈ 1–2 weeks equivalent) or `big-batch` (≈ 6-week cycle), or a custom cap | **The PM decides** how much the problem is worth. This is not an estimate. | Inverts sizing (§4.1): sets the budget, and the spec is shaped to fit |
| **NoEstimates / right-sizing** | none. Every item is sliced until each slice is about 1–3 days equivalent (here: work orders S or M, doc 16 §5). | planner and spec writer slice, and the readiness verifier enforces the size | effort = **slice count**. Forecasts come from throughput (accepted slices per week), not from estimates. |
| **Composite AI-era effort** (default) | `w1·norm(agent_usd) + w2·norm(human_min) + w3·norm(lead_time)` | engine | effort / job size |

### Comparison

| Method | Best for | Key advantage | Weakness here |
|---|---|---|---|
| T-shirt | Early roadmap, big initiatives | Fast, low-friction alignment | Too coarse for WSJF math without a mapping table |
| Fibonacci points | Work-order level engineering | Captures complexity and uncertainty, with widening gaps | Units are team-relative. Agents have no "team velocity" intuition. |
| Shape Up appetite | Preventing scope creep | Caps time before building, and scope flexes | Needs a PM willing to cut scope at shaping time |
| Person-weeks | RICE, execs, capacity | Easy to translate into calendar and cost | Misleading when agents do most of the build. Use human-equivalent weeks. |
| NoEstimates | Mature, steady flow | No time wasted estimating | Needs consistent slicing and a few weeks of throughput history |
| Composite AI-era effort | This factory | Reflects where effort actually goes (spec, review, decisions) | Needs calibration (DiagMtrc14) |

### 4.1 Appetite mode (Shape Up)

When a backlog or intent sets `sizing: appetite@1`, sizing is **inverted**:
1. At G1 the PM sets an appetite, `small-batch` or `big-batch`, or a custom cap in USD, human minutes, and lead time.
2. The appetite **becomes the profile budget** (`budget.maxUsd`, a human-minute cap, `slaMinutes` for the lead time) and the **spec size budget** (doc 16 §5): small-batch uses at most the `medium` tier, and big-batch uses at most `high`.
3. Planning and council **shape the solution to fit the appetite**. Scope that doesn't fit goes to `out_of_scope` or into a follow-up intent. It is never squeezed in.
4. **Circuit breaker**: if the appetite is exhausted, the change is not extended by default. It goes to `blocked`, and the PM chooses to *ship what's accepted*, *re-shape as a new intent*, or *drop it*. This is P14, in its Shape Up form.
5. In scoring, the appetite stands in for effort (`effort = appetite cap`), so value-per-appetite models work: RICE, WSJF, and ICE with ease = 1/appetite.

### 4.2 NoEstimates mode
`sizing: noestimates@1` sets effort to the slice count after planning and spec. The engine forecasts delivery dates from the trailing throughput of accepted work orders per week, and shows p50 and p85 dates on the backlog view. It needs at least about 10 accepted work orders of history. Before that, it falls back to composite AI-era effort.

In an AI-native team, classic ease (developer days) misleads. Much of the effort moves to **specifying, reviewing, and deciding**. The default composite effort weights human minutes highest (w2 = 0.5).

**Re-sizing**: the size is estimated at G1 (coarse) and re-computed after G3 (from work orders). If the rank changes by more than a threshold (default 3 positions), the backlog view flags it for the PM.

## 5. Ranking policy (`backlog/config.md`)

```yaml
backlogs:
  demo-app:
    prioritization: rice@1
    sizing: composite-ai-effort@1
  factory:
    prioritization: wsjf@1
    sizing: fibonacci@1
  release-2027Q1:
    prioritization: { composite: [moscow@1, rice@1] }   # class first, then score within class
ranking:
  hardConstraints: [dependencies, policy-labels, wip-limits]   # never overridden by score
  interleave: { targets: [factory, demo-app], rule: alternate-when-ready }   # doc 18 §4
  manualPins: allowed           # PM can pin an item; pin requires a reason and is audited
  rerankOn: [input-changed, model-changed, item-accepted, outcome-recorded]
```

Order of evaluation:
1. Exclude items whose dependencies aren't done.
2. Apply class ordering (if the model is categorical or composite).
3. Sort by score within each class, then by tie-breakers.
4. Interleave targets.
5. Apply manual pins.
6. Apply WIP limits.

## 6. Where inputs come from (and how they stay honest)

| Source | Example | Guardrail |
|---|---|---|
| **Estimator seat** (new, sonnet) | Proposes Impact, Confidence, Time Criticality, with a rationale and cited evidence | Can't set Confidence above `medium` without ≥ 2 independent evidence items (interview, data, ticket cluster) |
| **Semantic layer** | Reach = number of franchisees using invoicing. Cost of delay = estimated royalty leakage per week. | The value carries provenance (metric ID + query + date) |
| **Sizing model** | Effort, ease, job size | Re-computed after G3 |
| **Human (PM)** | Confirms or edits any input | Edits that differ from the proposal are recorded with a reason. The diff feeds calibration. |
| **Outcome data (G5)** | Actual impact vs predicted, from the post-release assessment (doc 11 §3.1) | Feeds estimator calibration (§8, DiagMtrc15) |

Inputs flagged `hypothesis` (for example from synthetic personas) cap confidence at `low`, whatever the model.

## 7. Control plane
- **Backlog view**: a ranked list per backlog with score, class, size, confidence, and dependencies. A model selector shows the ranking under any model.
- **Compare**: two models side by side (for example RICE vs WSJF), with rank deltas highlighted. This is useful when discussing trade-offs with stakeholders.
- **Sensitivity**: for each item, the smallest input change that would move it past the next item ("+1 reach tier ⇒ overtakes A4").
- **Model editor**: edit or add models (inputs, scales, formula, classes). There is a dry-run on the current backlog before saving.
- **Scoring card**: on G1 and on the change detail, showing inputs, evidence, proposer, and confirmer.

## 8. Calibration and metrics

| ID | Metric | Formula |
|---|---|---|
| DiagMtrc14 | **Effort estimation error** | `abs(actual effort − estimated effort) ÷ estimated`, per sizing model, p50 |
| DiagMtrc15 | **Impact calibration** | Predicted Impact class vs the G5 outcome, as a confusion matrix per estimator and per human |
| DiagMtrc16 | **Rank churn** | Mean absolute rank change per week. High churn means unstable inputs. |
| DiagMtrc17 | **Override rate** | % of estimator-proposed inputs that the PM edited. A high rate means the estimator needs tuning (retro). |
| DiagMtrc18 | **Model agreement** | Kendall τ between the rankings of two models on the same backlog. Low agreement means the choice of model matters, so discuss it. |

Retro proposals can tune scales, weights, and estimator prompts. The factory benchmark (doc 14 §9) gets a **ranking fixture**: a frozen backlog with known-correct orderings for regression-testing model and engine changes.

## 9. Workflow integration
- **Intake**: triage plus the estimator propose inputs and size. The engine computes a provisional score.
- **G1**: the PM sees the scoring card and confirms the inputs. Approval puts the change into the ranked backlog, unless it is pulled immediately.
- **Planning**: slices inherit the parent's inputs and are re-scored individually.
- **After G3**: re-size from work orders, re-score, and flag the change if its rank shifted.
- **G5 / learn**: the outcome is recorded against the predicted impact, which feeds calibration.

## 10. Plan impact
- Factory backlog item **F10, pluggable scoring**: model registry, safe formula evaluator, estimator seat, backlog view, compare. `target: factory`, prioritized by WSJF.
- Until F10 ships, K0 orders the backlog using the static order in doc 18 §4.
