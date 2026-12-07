# 18. Self-hosting: the factory is its own first target

The factory is built and improved **by the factory**, in parallel with the demo app. Every capability after a minimal kernel arrives as a change with an intent, a council, a spec, gates, and acceptance, like any demo-app feature.

Why:
- **Dogfooding is the strongest evidence.** If the process can't build its own control plane, it can't build ServiceMinder features.
- **Fast feedback on the process.** Friction found while building the factory is fixed *in* the factory, through retro proposals (doc 11).
- **A better demo.** The audit trail shows the PM directing agents on *two* products: a tool and a customer-facing app.

## 1. Bootstrap: kernel K0 (built outside the factory)

A compiler needs a first compiler, and the factory has the same chicken-and-egg problem. **K0** is the smallest set of parts that can run one change end to end with humans at the CLI. It is built directly in a Claude Code session, with ordinary code review and no factory.

| K0 component | Minimum |
|---|---|
| State machine + file store | doc 04 states as a transition table, `state.json`, `audit.jsonl` (hash-chained), `telemetry.jsonl` |
| Policy core | P1 (only the engine transitions), P3 (loop caps), P4 (budget ceiling), P5 (G3/G4 never auto), P6 (secret scan), P8 (author ≠ reviewer) |
| Agent runner | `claude -p` with model, JSON schema, per-call budget, tool allowlist, cwd, and trace capture |
| Seats | triage, PM (also synthesizes), architect, skeptic, spec writer, builder, one reviewer. This is the `fast` council. |
| Deterministic gate | `npm run check` in a worktree, plus a diff scan and protected paths |
| Gates | **CLI only** (`factory gate <id> G3 approve --by martalorenc`, or by name: `gate <id> spec-freeze approve`). The web UI comes later and is built by the factory. |
| Org chart and twins (suggest only) | `company-os/org/people.json`, advisory gate owners in the brief, one `twin` seat call per owner with consent and history, P28 (twins never decide). Added to K0 at the user's request; delegation is F19 (doc 04 §3.1). |
| Profiles and templates | `fast` and `standard` presets. Templates loaded from `templates/`, with no editor yet. |
| Benchmark seed | 5 frozen fixtures with planted defects (doc 14 §9), so the first factory changes have a safety net |
| Negative control tests | The 5 from doc 14 §9 |

K0 exit criteria:
- One demo-app change (backlog #1, tenancy) and one factory change (F1, below) both reach `done` through the CLI.
- The benchmark and the negative control tests pass.
- K0 is tagged **`factory/v0`**.

## 2. Build with N, ship N+1

```mermaid
stateDiagram-v2
    state "factory/releases/v0 (active)" as v0
    state "change F3 (target: factory)<br/>in worktree, processed by v0" as f3
    state "factory/releases/v1 (activated)" as v1
    [*] --> v0
    v0 --> f3: runs
    f3 --> v1: G4 accept + benchmark ≥ v0<br/>+ negative tests pass
    v1 --> v0: regression? factory rollback v0
```

- **The running factory always executes from a pinned release** (`factory/releases/vN`), never from the worktree it is modifying. A change can't weaken the gates that judge it.
- **Activation** of vN+1 happens only after G4 accept, a factory benchmark result at least as good as vN's, negative control tests passing, and a "smoke change" (a trivial demo-app change run end to end on vN+1).
- **Rollback** is one command. Changes in flight finish on the version they started on, since the version is pinned in `state.json`.
- The audit trail records which factory version processed every change. Metrics can be compared by factory version (doc 13 rule 7).

## 3. Two targets, one workflow

Every change declares `target: factory | demo-app`.

| Aspect | `target: demo-app` | `target: factory` |
|---|---|---|
| Worktree root | `demo-app/` | `engine/`, `control-plane/`, `seats/`, `templates/`, `profiles/`, `company-os/`, `bench/` |
| Gate commands | demo-app `npm run check` (tests, parity, tenancy, ratchet) | factory `npm run check:factory` (engine unit tests, negative controls, **benchmark**, ratchet) |
| Validation contract | API and user-path checks | Engine behavior checks (transition tables, policy enforcement), UI flows for control-plane changes |
| Default profile | per backlog item | `standard`. **Kernel paths force `thorough`.** |
| Release | Tier A merge, or Tier B rollout | New pinned factory release `vN+1` (§2) |

### Kernel-protected paths (label `factory-kernel`, applied automatically by path)
`engine/state-machine/**`, `engine/policies/**`, `engine/gate-runner/**`, `engine/budget/**`, `bench/**`, `company-os/constitution.md`

Policy **P18 (kernel changes):**
- the `thorough` profile
- G2, G3, and G4 are mandatory
- the benchmark plus negative control tests
- a **second human approval** at G4 (two named approvers, or the same PM after a cooling-off period of 12 hours or more, configurable)
- autonomy stays at **L0 permanently**
- the builder may not edit `bench/` and the policy code in the same change. This stops a change from moving the target and the shooter together.

## 4. Combined backlog (interleaved by dependency)

`F` = factory target, `A` = demo-app target. Bold items are must-ship.

| Order | Item | Target | Built on | Why now |
|---|---|---|---|---|
| 0 | **K0 kernel** | (bootstrap) | n/a | n/a |
| 1 | **A1 Tenant hierarchy and isolation** | demo-app | v0 | First real test of K0. **Done** 2026-12-06. |
| 1a | **A8 Fix the intermittent database startup hang** | demo-app | v0 | Added after A1 was accepted. `openDb()` hangs intermittently under the test runner, so every gate run risks a timeout, and A1 lost a build loop to it. A cheap `fast` run. Runs before A0. **Done** 2026-12-07. |
| 1b | **A0 App shell and status page** | demo-app | v0 | Warm-up added while A1 was in flight. A cheap `fast` run (forecast $1–3) on a visible page that later items add links to. Runs after A1 is accepted and after A8, so its base includes the tenant model and a reliable gate. **Done** 2026-12-07. |
| 1c | A10 Locations page | demo-app | v0 | Appended 2026-12-07 as the first clickable page, when the PM set the first version as A10, A2 and A3. Not must-ship. **Done** 2026-12-07. |
| 2 | **F1 Control plane: board + change detail (read-only)** | factory | v0 | Visibility before more automation |
| 3 | **F2 Gate pages G1–G4 in the UI** | factory | v1 | Replaces CLI gates and lowers M12 human minutes |
| 4 | **A2 Jobs and invoices** | demo-app | v2 | Ran early on K0 v0, before F1–F2, as part of the first version. **Done** 2026-12-07 (change `A2-jobs-invoices-r2`). |
| 5 | **F3 Full council (7 seats, moderated rounds, G2 cards)** | factory | v2 | A2 retro is likely to show missing NFR coverage |
| 6 | **F4 Clarify + validation contract + oracle blindness (P9, P16)** | factory, `factory-kernel` | v3 | Needed before the money showcase |
| 6a | **F17 Non-functional review: labels, packs, perf smoke, migration reversibility (doc 12 §9)** | factory | v4 | Cheap Node checks that should guard A3, which adds royalty tables and money endpoints. Deterministic checks first; the privacy and security seats can follow. |
| 7 | **A3 Royalty calculation with parity** | demo-app | v5 | Showcase. Pulled forward onto K0 v0 as part of the first version; **in progress** since 2026-12-07. |
| 7a | **F18 Release control: flags, canary, synthetic traffic generator (Q-D3), post-release assessment, experiments (doc 12 §10, doc 11 §3.1)** | factory | v5 | Canary and post-release assessment are the default for every feature change (P25–P27). Landing right after A3 lets A3's learn window and G5 run on it, which closes the north-star loop for the showcase. The experiment readout is the last part and may slip to stretch. |
| 8 | F5 Context broker + semantic layer (doc 17) | factory | v6 | Retro data on spec defects should justify it |
| 9 | F6 Metrics dashboard (doc 13) + trace scorers | factory | v7 | Enough changes exist to measure |
| 10 | F7 Profiles and templates editors + forecast | factory | v8 | n/a |
| 11 | A4–A7 | demo-app | v8+ | Stretch |
| 11a | A9 Location contact details | demo-app | v0 | Stretch: drafted with the `/new-intent` skill and submitted out of order on 2026-12-06 as the first `pii` change. Not must-ship. **Done** 2026-12-07. |
| 12 | F8 Delivery Tier B (doc 15) | factory | v9 | Stretch |
| 13 | F9 Autonomy ladder, retro → tuning automation | factory | v10 | Stretch |
| 14 | F10 Pluggable scoring (doc 19) | factory | v11+ | Stretch. Replaces this static order. |
| 15 | F11 Work hierarchy (doc 20) | factory | v11+ | Stretch |
| 16 | F12 Incident management (doc 21) | factory | v11+ | Stretch |
| 17 | F19 Twin delegation and shadow scoring (doc 14 §7.1, doc 04 §3.1) | factory | v11+ | Stretch. Needs DiagMtrc28 agreement data per person on a gate × label pair first. Also covers enforced gate routing. K0 already has twins in suggest mode. |

Later factory items: **F11, work hierarchy** (doc 20) and **F12, incident management** (doc 21). F13–F16 are listed in doc 22 §7. **F19** (twin delegation and shadow scoring) is stretch: K0 ships twins as suggestions only (P28), and delegation waits for agreement evidence. **F17** (non-functional review) and **F18** (release control) are must-ship because they guard and assess the A3 showcase. Both are under theme TH-F. This static order is used until **F10, pluggable scoring (doc 19)** ships. After that, the backlog is ranked by the configured models: WSJF for `factory` and RICE for `demo-app` by default, combined with the hard constraints. The order is a *proposal*. The planner may re-propose it, and G1 confirms. The rule: **a factory capability is built when the retro evidence from the previous changes asks for it.** That is how "build it when needed" becomes explicit.

## 5. Risks specific to self-hosting

| Risk | Mitigation |
|---|---|
| A change weakens its own judge | Pinned releases (§2), P18, separation between `bench/` and policy code |
| A bad factory release blocks all work | One-command rollback. In-flight changes stay on their version. A smoke change is run before activation. |
| Recursion and confusion over which factory processed what | Factory version in every audit line and on every card |
| Factory work starves the demo app (yak-shaving) | The combined backlog alternates. A WIP limit of 1 factory change and 1 demo-app change in build. M11 is reported per target. |
| Benchmark too small to catch regressions | It grows with every escaped defect: each escape adds a fixture (retro rule) |
| Kernel built by hand isn't held to factory standards | K0 is held to the same `npm run check:factory`. Its spec is written retroactively via the recover stage once F4 exists, so the kernel gets spec-anchored too. |

## 6. Metrics
All doc 13 metrics are reported **per target**. Two are added:
- **DiagMtrc12 Factory version impact:** M1, M2f, M7b, M8, and M11 for demo-app changes, compared across factory versions vN and vN+1, on comparable profiles and complexity (doc 13 §5a rule 5).
- **DiagMtrc13 Self-hosting share:** the % of factory code (by lines) that reached `main` through accepted factory changes rather than K0. The target is that it grows from 0% at v0 to most of the code by v6.
