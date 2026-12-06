# 20. Work hierarchy: themes, epics, features, stories, tasks, bugs

Agile structure runs from big-picture goals down to day-to-day execution, and the factory runs on it. As with scoring (doc 19), the hierarchy is **configuration**: types, levels, parent rules, and per-type workflow can be renamed, added, or removed. Adapters map it to Jira, Linear, or Azure DevOps.

## 1. Default hierarchy, and how each level maps to the factory

```mermaid
flowchart TD
    TH1["Theme (strategic goal)<br/>TH-1 'Trustworthy money'<br/><i>← company-os/strategy/bets.md</i>"]
    E2["Epic (initiative, hypothesis)<br/>E-2 'Royalties from recorded work'<br/><i>← intent + planning (splits)</i>"]
    F7["Feature (shippable capability)<br/>F-7 'Royalty calculation w/ parity'<br/><i>← ONE change = ONE OpenSpec change</i>"]
    S71["User story<br/>S-7.1 'As franchisor finance I see…'<br/><i>← OpenSpec requirement (+ scenarios)</i>"]
    S711["Acceptance criteria<br/>S-7.1.1 WHEN/THEN + Evidence<br/><i>← scenario → validation contract check</i>"]
    WO702["Task<br/>WO-7-02<br/><i>← work order (S or M)</i>"]
    TH1 --> E2 --> F7
    F7 --> S71 --> S711
    F7 --> WO702

    subgraph XC["Cross-cutting types"]
        B14["Bug<br/>B-14: attaches to a feature/story;<br/>fast-lane change"]
        SP3["Spike<br/>SP-3: time-boxed research →<br/>decision record, no merged code"]
        EN5["Enabler / chore<br/>EN-5: technical/factory work<br/>with no direct user story"]
    end
    B14 -. attaches to .-> F7
    SP3 -. parent .-> E2
    EN5 -. parent .-> TH1
```

| Level | What it is | Factory construct | Workflow | Human decision point |
|---|---|---|---|---|
| **Theme** | A strategic goal or bet with an outcome metric | A container. Not a change. | none. Reviewed quarterly. | Investment allocation (§4) |
| **Epic** | A large initiative with a hypothesis, too big for one change | An intent with `planning.enabled: true`. The planner splits it into features. | intake → G1 → planning → G1-split | G1, G1-split, and epic-level G5 (outcome) |
| **Feature** | A shippable capability, usable on its own | **One change** (full workflow, one OpenSpec change folder) | Full lifecycle (doc 04) | G1–G4 (+G5 optional) |
| **User story** | A user-facing requirement inside a feature | An OpenSpec `### Requirement:` in the delta spec, in story form | Written in `spec`. Validated by readiness (INVEST, §5). | G3 (as part of the spec) |
| **Acceptance criterion** | Testable behavior | `#### Scenario:` WHEN/THEN with an Evidence line, compiled into the validation contract | `spec` → contract → verify | G4 per-scenario check |
| **Task** | A unit of build work, about 1–4 h equivalent | **Work order** (doc 12 §3) | `build` → `verify` | n/a. Covered by G3 and G4. |
| **Bug** | Observed behavior differs from the spec or from expectation | A change of type `bug`, using the bugfix template set and the `fast` profile by default | intake → G1 → (no council unless labels force it) → spec (repro + fix) → G3 → build → G4 | G1, G3, G4 |
| **Spike** | Time-boxed research to retire an unknown | A change of type `spike` with an appetite cap | intake → G1 → research seat → decision record → G4 (accept findings) | G1, G4 |
| **Enabler / chore** | Technical or factory work | A change, usually `target: factory` | Per profile | Per profile |

**Which level is "a change"** is configurable (`changeLevel`). The default is `feature`. A team that prefers smaller units can set `changeLevel: story`, which makes each story its own change and turns the feature into a grouping container. Bugs, spikes, and chores are always changes.

## 2. Hierarchy configuration (`work/hierarchy.md`, versioned)

```yaml
id: hierarchy
version: 1
changeLevel: feature
types:
  theme:   { prefix: TH, parent: null,             template: theme@1,  container: true }
  epic:    { prefix: E,  parent: [theme],          template: epic@1,   container: true, planning: required }
  feature: { prefix: F,  parent: [epic],           template: intent@1, change: true }
  story:   { prefix: S,  parent: [feature],        location: openspec-requirement }
  task:    { prefix: WO, parent: [story, feature], location: work-order }
  bug:     { prefix: B,  parent: [feature, story, epic], template: bug@1, change: true,
             profile: fast, templateSet: bugfix, regressionTest: required }
  spike:   { prefix: SP, parent: [epic, feature],  template: intent@1, change: true,
             sizing: appetite@1, mergesCode: false, output: decision-record }
  enabler: { prefix: EN, parent: [theme, epic],    template: intent@1, change: true }
scoring:                                  # doc 19, per level
  theme:   { model: allocation@1 }        # % capacity, not a score
  epic:    { model: wsjf@1, sizing: tshirt@1 }
  feature: { model: rice@1, sizing: composite-ai-effort@1 }
  bug:     { model: severity-x-reach@1 }
rollups: [status, progress, cost, human-minutes, outcome-metric, risk-labels]
orphans: forbidden                        # every non-theme item has a valid parent (P20)
```

Renaming works through `labels`. For example, Azure DevOps naming (Epic → Feature → User Story → Task → Bug) or SAFe (Strategic theme → Epic → Capability → Feature → Story) is a label change, not a code change.

## 3. Per-type rules

### Theme
- Fields: goal, outcome metric (**semantic ID**, doc 17), target and horizon, owner, capacity allocation %.
- Themes are never built directly. Their progress is the rollup of their epics, plus the outcome metric trend.

### Epic
- **Hypothesis statement** (SAFe-style): *"For {who}, who {problem}, the {initiative} is a {solution type} that {benefit}. We'll know we're right when {leading indicator / metric} reaches {target}."*
- It has an appetite (Shape Up) or a T-shirt size, an MVP definition, the features list (from planning), and non-goals.
- Epic-level G5 asks whether the hypothesis was validated: continue, pivot, or stop the remaining features.

### Feature (= change)
- The current intent template applies, plus a mandatory `parent: E-…`.
- One OpenSpec change folder, named after the feature ID: `openspec/changes/F-7-royalty-calc/`.

### User story (inside the feature's delta spec)
```
### Requirement: S-7.1 Franchisor sees royalty lines per location
As franchisor finance, I want royalty lines per location per period computed from recorded invoices,
so that I stop rebuilding spreadsheets from self-reported numbers.
#### Scenario: S-7.1.1 Period rounding matches legacy
- WHEN …  - THEN …  - Evidence: parity R-017; test royalty.period-rounding
```

### Task (= work order)
`traces_to` must include the story IDs. `estimate: S|M` comes from the size guard (doc 16 §5).

### Bug
- Fields: observed vs expected behavior, repro steps, environment, **severity** (S1–S4), affected tenants and money (labels), **originating change** (if known) → recorded as `defect.escaped` against it (M7b attribution, doc 13).
- **Rule:** the validation contract must include a **repro test that fails before the fix** (P16 applies). The fix is accepted only when the repro passes and no locked scenario regresses (P10).
- Severity routing: S1/S2 with a `money` or `tenancy` label → `standard` profile and mandatory G2–G4. S3/S4 → `fast`.
- When the bug reveals a spec gap, the retro must propose a spec delta, so the bug becomes a missing scenario rather than a one-off patch. This is "think bigger than the ticket."

### Spike
The output is a decision record plus an optional throwaway prototype. No merge to `main`. The appetite is enforced by P14 (circuit breaker).

## 4. Capacity allocation across themes (portfolio level)
Themes get a capacity share, for example *TH-1 Trustworthy money 40%, TH-2 Tenant-safe platform 25%, TH-3 Network visibility 15%, TH-F Factory capability 20%*. The ranking policy (doc 19 §5) adds an allocation constraint: when a theme is over its share in the trailing window (measured by cost + human minutes), its items are deprioritized until the balance recovers. Allocation is set and changed by the PM, and every change is audited.

## 5. Quality checks per level (readiness additions)

| Level | Check |
|---|---|
| Epic | The hypothesis has a measurable indicator referencing a semantic metric. Features cover the MVP. Non-goals are present. |
| Feature | Has a parent epic. Size is within the spec budget (doc 16). Delivers user-visible value on its own (otherwise it's an enabler). |
| Story | **INVEST**: Independent, Negotiable, Valuable, Estimable, Small (fits the work-order size guard), Testable (≥ 1 scenario with evidence). Has an "As a / I want / so that" with a persona from `company-os/customers/personas`. |
| Task | Traces to a story. Has allowed paths. S or M size. |
| Bug | Repro steps are present. The repro test fails first. Severity is set. The origin is linked or marked unknown. |

**P20 (hierarchy integrity):** no orphans. Every task traces to a story, every story to a feature, every feature to an epic, and every epic to a theme. The traceability matrix (doc 12 §7) starts at the theme. Gaps block G3 for that change.

## 6. Rollups
Computed by the engine from children:

| Rollup | Rule |
|---|---|
| Status | An epic is `in progress` if any feature has started, and `done` when all MVP features are done (non-MVP features may remain) |
| Progress | Accepted scenarios ÷ total scenarios (feature). Accepted features ÷ MVP features (epic). |
| Cost / human minutes | Sum over descendants (M11, M12), compared against the epic's appetite |
| Risk | Union of child labels (`money`, `tenancy`) |
| Forecast | Epic completion p50/p85 from NoEstimates throughput of features or work orders (doc 19 §4.2) |
| Outcome | Theme and epic indicators from semantic metrics, plus G5 verdicts of their features |

## 7. Control plane views
- **Hierarchy tree**: theme → epic → feature → stories and tasks, with status, progress bars, cost vs appetite, and labels. Expand and collapse.
- **Board swimlanes**: by epic or theme. Feature changes move across workflow columns (doc 07), and a card shows its story and task progress.
- **Portfolio view**: themes with capacity allocation vs actual, and outcome metric trends.
- **Bug view**: open bugs by severity, the originating change, and escape attribution (M7b by epic).

## 8. Adapter mapping

| Ours | Jira | Linear | Azure DevOps | GitHub |
|---|---|---|---|---|
| Theme | Initiative (Premium) / label | Initiative | Epic (portfolio) | Milestone / label |
| Epic | Epic | Project | Epic | Issue + `epic` label |
| Feature | Story or Feature issue type | Issue | Feature | Issue |
| User story | Story or a section in the feature description | Sub-issue or description section | User Story | Task list item |
| Task | Sub-task | Sub-issue | Task | Task list item / linked PR |
| Bug | Bug | Issue + `bug` label | Bug | Issue + `bug` label |
| Spike | Spike / Task | Issue + `spike` label | Task + tag | Issue + label |

The mapping is part of each adapter's config, so changing tools doesn't change the factory.

## 9. Example: the combined backlog as a hierarchy (doc 18 §4)

| Theme | Epic | Features (changes) |
|---|---|---|
| TH-2 Tenant-safe platform | E-1 Tenant hierarchy and isolation | F-1 (= A1) |
| TH-1 Trustworthy money | E-2 Royalties from recorded work | F-2 jobs and invoices (A2), F-3 royalty parity (A3), F-4 period close and locking (A4) |
| TH-3 Network visibility | E-3 Territories and leads | F-5 (A5) |
| | E-4 Network insights | F-6 rollups and benchmarking (A6) |
| | E-5 Brand consistency | F-7 brand templates (A7) |
| TH-F Factory capability | FE-1 Visibility and human gates | F1 board, F2 gate pages |
| | FE-2 Spec quality | F3 full council, F4 clarify + validation contract |
| | FE-3 Context and measurement | F5 context broker, F6 metrics + scorers, F10 scoring |
| | FE-4 Delivery and autonomy | F8 Tier B, F9 autonomy ladder |

## 10. Plan impact
- Factory backlog item **F11, work hierarchy**: hierarchy config, parent validation (P20), rollups, tree and portfolio views, bug template, adapter mappings. `target: factory`, under FE-1.
- Until F11 ships, K0 supports a flat `parent` field on intents and the `bug` type. That's enough for A1–A3.
