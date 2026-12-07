# 05. Work profiles: configurable process per intent

Every new piece of work runs under a **profile**. A profile is a named preset that the intent can override field by field. The resolved profile is snapshotted into `state.json` at G1, so a running change is never affected by later edits to the preset.

The policy rules in doc 04 §4 always win over profile settings.

## 1. Dimensions

| Dimension | Field | Effect |
|---|---|---|
| **Cost** | `budget.maxUsd`, `budget.maxTokens`, `budget.perCallMaxUsd` | Ledger limits. `perCallMaxUsd` is passed to `--max-budget-usd`. |
| | `budget.onThreshold` (`pause` \| `degrade`) and `budget.thresholdPct` | At threshold, either block for a human or degrade (see §3) |
| **Speed** | `speed` (`fast` \| `balanced` \| `thorough`) | Sets parallelism, round caps, and reviewer breadth if those aren't set explicitly |
| | `parallelism` | Maximum concurrent agent calls |
| | `slaMinutes.<state>` | Highlights breaches on the board |
| **Discussion depth** | `council.seats[]` | Which seats participate |
| | `council.maxRounds` | Hops after round 1 (0–3) |
| | `council.earlyStopOnConsensus` | Skip the remaining rounds once `open[]` is empty |
| **Planning** | `planning.enabled`, `planning.maxSlices`, `planning.prototype` | Optional planning phase. `prototype: true` asks for a clickable or throwaway prototype artifact before the council. |
| **Complexity → models** | `complexity` (`auto` \| `low` \| `medium` \| `high` \| `critical`) | `auto` uses the triage estimate |
| | `models.tiers` | Maps each complexity level to a model, e.g. low→haiku, medium→sonnet, high→opus, critical→fable |
| | `models.seatOverrides` | Pins a seat to a model regardless of tier, e.g. skeptic→opus |
| | `models.fallback` | Passed to `--fallback-model` |
| **Quality of service** | `qos.tier` (`bronze` \| `silver` \| `gold`) | A preset bundle for the fields below |
| | `qos.readinessThreshold` | Minimum spec score, 0–100 |
| | `qos.loopCaps.{spec,build,review}` | Bounded by the policy maximums |
| | `qos.reviewers` (`risk` \| `all` \| list) | Reviewer selection |
| | `qos.gates.G2` (`always` \| `on-open-items` \| `skip-if-consensus`) | G1, G3, and G4 are never skippable |
| | `qos.requireParity`, `qos.requireTenancyTests` | Forced on by labels (P2) |
| **Labels** | `labels[]` (set at triage, confirmed at G1) | `money` and `tenancy` force their reviewer, gates, and checks (P2). `pii`, `security`, `ui`, `perf`, and `data-migration` force their council seat, reviewer, policy pack, and checks (P23, doc 12 §9). By design, a label adds its seat to `council.seats` even when the preset leaves it out, and the degrade ladder never drops it. **K0:** this seat forcing is designed and deferred (P23 is not wired, [DEFERRED](DEFERRED.md) §1). Seats run only when the profile lists them, and an intent can add one through `overrides.council.seats`, as A9 did with `privacy`. |
| **Release** | `release.flag` (`required` \| `optional`) | Whether a feature change must ship behind a registered flag. Required for feature changes by default (P25). |
| | `release.flagMaxAgeDays` | Days a flag may stay at 100% before a cleanup change is created. Default 30. |
| | `experiment.enabled` | Allows the intent's optional `experiment` block (doc 12 §10.3). Off by default. The intent turns it on. |
| **Learning loop** | `retro.enabled`, `learn.enabled`, `learn.windowDays` | The post-acceptance retro (factory tuning), plus the post-release assessment and G5 (doc 11 §3). The window defaults to 14 days in the POC; the north star uses 30 days (doc 13 §1). For feature changes a profile may lengthen the window but can't turn learn off (P27). |
| **Templates** | `templates.<artifact>` = `id@version` | Which template version each stage uses (doc 06) |
| | `templates.design`, `templates.design-demo-app` = `<file>@version` | Which design system version a `ui` change builds against: `DESIGN.md@1` for the control plane, `demo-app/DESIGN.md@1` for the demo app (doc 06 §4.1). Pinned with the rest of the profile, so a running change keeps its version. |
| **People** | `twins.enabled` | Shows a digital-twin suggestion for each gate owner with consent and history in the gate brief (doc 04 §3.1, doc 10 §2.2). On in all three presets. Suggestions only: a twin never decides (P28). A twin call that fails or doesn't fit the budget is skipped, never blocking. |
| **Integrations** | `adapters[]` | Where state is mirrored. The POC uses `local-kanban`. |

## 2. Presets

| Field | `fast` | `standard` | `thorough` |
|---|---|---|---|
| budget.maxUsd | 3 | 10 | 30 |
| onThreshold | degrade | pause | pause |
| planning.enabled | false | false | true |
| council.seats | PM, Architect, Skeptic | + UX, Analytics, Performance/NFR | all 7 standing seats |
| council.maxRounds | 0 | 1 | 2 |
| complexity tiers | low→haiku, else sonnet | low→haiku, med→sonnet, high→opus | med→sonnet, high→opus, critical→fable |
| readinessThreshold | 70 | 80 | 90 |
| loopCaps (spec/build/review) | 1/2/1 | 2/3/2 | 3/5/3 |
| reviewers | risk | risk | all |
| G2 | skip-if-consensus | on-open-items | always |
| release.flag | optional | required | required |
| release.flagMaxAgeDays | 30 | 30 | 30 |
| experiment.enabled | false | false | false |
| learn.enabled (window) | false (14 days) | true (14 days) | true (14 days) |
| twins.enabled | true | true | true |
| templates (intent, design, design-demo-app) | intent@1, DESIGN.md@1, demo-app/DESIGN.md@1 | same | same |

**K0 note.** The shipped presets in `profiles/*.json` map every complexity tier to `opus`, with `models.allowlist: [opus]`, so all profiles are Opus-only today. The tier column above is the design target (see [DEFERRED](DEFERRED.md)).

By design, labels add the privacy and security seats (`pii`, `security`) and the performance/NFR seat (`perf`) in every preset, per P23. In K0 this is deferred ([DEFERRED](DEFERRED.md) §1): seats run when the profile lists them, and an intent adds a seat through `overrides`, for example `council: { seats: [pm, architect, skeptic, ux, analytics, nfr, privacy] }` (A9). Feature changes always get a canary and a post-release assessment, even under `fast` (P27).

Example override inside an intent:

```yaml
profile: standard
overrides:
  planning: { enabled: true, maxSlices: 3 }
  council: { maxRounds: 2 }
  budget: { maxUsd: 15 }
```

## 3. Degrade ladder (when `onThreshold: degrade`)

The engine applies these steps in order until the projected cost fits the remaining budget:
1. Drop council rounds beyond round 1.
2. Downgrade non-pinned seats one tier, e.g. opus to sonnet.
3. Reduce reviewers to the mandatory set only.
4. If it still doesn't fit, go to `blocked`, because spend is past the hard ceiling (P4).

Each step is logged as a `budget.degraded` event and shown on the card.

## 4. Cost forecasting (shown at G1)

`forecast = Σ over planned calls (expected_tokens(seat, stage) × price(model))`. The terms come from:
- expected tokens: a running average per seat and stage, from past `events.jsonl` files. Before any history exists, conservative defaults are used.
- planned calls: derived from seats, rounds, loop caps (expected, not maximum), and reviewers.

G1 shows the forecast as a range (expected to maximum), together with the budget. After `done`, the forecast and actual cost are compared so the forecast improves over time.

## 5. Further proposals

| Proposal | Value |
|---|---|
| **Auto-profile suggestion**: triage proposes a profile from labels and complexity, and the human confirms at G1 | Less configuration work, and the right amount of process by default |
| **Prompt caching awareness**: put the stable `company-os/` pack first in every prompt | Lower cost for repeated council calls |
| **Consensus confidence**: seats return confidence, and low-confidence agreement still escalates to G2 | Stops "agreeing" when every seat is unsure |
| **Seat budgets**: a cap on each seat's share of the change budget | Prevents one verbose seat from consuming the budget |
| **Profile A/B**: run the same intent under two profiles on a fork and compare cost against defects caught | Evidence for which process is worth its cost |
| **Risk-weighted review sampling**: low-risk changes get a 20% random deep review | Keeps reviewers honest without paying for full review on everything |
| **Escalation channel per profile**: gold profiles notify Slack when a gate opens (once the adapter exists) | Human latency is often the real bottleneck |
| **Time-boxed gates**: a gate with no decision after an SLA pings again and never auto-approves | Prevents stalls while keeping humans in control |
