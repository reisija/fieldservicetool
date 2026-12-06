# Open questions

The status of each question is `open`, `answered`, or `deferred`. When a question is answered, record the answer, its source, and the date, then link the decision record if one exists.

Deferred questions are also listed, with their triggers, in [DEFERRED](DEFERRED.md).

Question IDs are prefixed `Q-` (for example `Q-B1`) so they don't read like backlog items (`A1`, `F1`) or gates (`G1`). Cite them the same way from other docs.

## A. Application and positioning (not factory development)

| # | Question | Why it matters | Owner | Status |
|---|---|---|---|---|
| Q-A1 | Does the Poland hiring process keep the US posting's requirement for a link to something built with AI, plus two sentences? | Determines whether this POC is required or a bonus | Alex ze PM (ask referrer) | open |
| Q-A2 | Is the repo shared publicly or privately? Is using the ServiceMinder name and public blog content OK? | Avoid looking like we speak for the company. No logos, and "proposal" framing throughout. | Alex ze PM | open |
| Q-A3 | Should the demo be a recording, a live walkthrough, or a repo-only link? | Effort spent on packaging | Alex ze PM | open |
| Q-A4 | What is the deadline for submission through the referrer? | Sets the scope cut-off: must-ship vs stretch | Alex ze PM | open |

## B. Runtime and agent execution

| # | Question | Why it matters | Status |
|---|---|---|---|
| Q-B1 | Should the runner use **`claude -p` subprocesses** or the **Claude Agent SDK** (TypeScript)? The SDK gives programmatic sessions, hooks, typed messages, and cost fields without parsing CLI output. | Affects the K0 runner design, testability, and the parallelism model | answered 2026-12-06: `claude -p` (CLI 2.1.287). A spike call returned `structured_output` and `total_cost_usd` with `--json-schema`, so the SDK is not needed for K0. |
| Q-B2 | Billing: API key or a subscription login? Is `total_cost_usd` meaningful under a subscription? | M11 and budgets depend on real cost numbers | answered 2026-12-06: no API key is set, so calls run under the logged-in account. `total_cost_usd` is still reported per call at list price (`costBasis: list`), so M11 and budgets use it as a notional cost. |
| Q-B3 | What are the rate limits and the safe concurrency for fan-out rounds of 7 parallel calls? | Council latency, and failures under load | open |
| Q-B4 | Are the current model aliases (`opus`, `sonnet`, `haiku`, `fable`) stable? Should model IDs be pinned per factory release? | Reproducibility across factory versions (doc 18 §2) | open. Leaning toward pinning IDs in each release. |
| Q-B5 | Does prompt caching apply across separate `claude -p` processes with an identical constitution prefix? | Cost forecast accuracy, and the context-pack ordering | open |
| Q-B6 | Builder sandboxing: are tool allowlists plus `--permission-mode` and the worktree cwd enough, or is the OS sandbox setting or a container needed? | Negative control tests must prove the builder can't escape | deferred 2026-12-06: K0 uses deny rules (`Read(./demo-app/legacy/**)`, `Read(./demo-app/test/parity/**)`, which also cover Glob and Grep, verified with a live call) plus the worktree cwd, and the negative controls pass. The Read tool can't be limited to a path set any other way, so a real OS sandbox or container is deferred ([DEFERRED](DEFERRED.md) §3). Source: `engine/runner/runner.ts`, `engine/negative-controls.test.ts`. |
| Q-B7 | Are there size limits or reliability issues for `--json-schema` with large structured outputs (council logs, work orders)? | Schema design per seat | open |
| Q-B8 | How are long-running stages handled, such as builder timeouts and resuming a half-finished worktree? | Crash recovery (FR-16) | open |

## C. Spec and OpenSpec

| # | Question | Status |
|---|---|---|
| Q-C1 | Does OpenSpec 1.3 `validate` and `archive` work non-interactively in CI and the engine? Can its templates be extended without forking? | answered 2026-12-06: yes. `openspec init --tools none`, `validate --strict --json --no-interactive`, and `archive --yes` all ran without prompts in a spike. |
| Q-C2 | Should work orders live inside the OpenSpec change folder, or in a sibling folder that OpenSpec ignores? | open |
| Q-C3 | Are the spec size budgets (doc 16 §5) the right numbers? Calibrate after 3 changes. | deferred |
| Q-C4 | Who plays "stakeholder review" at G1 for factory-target changes? The PM only, or the engineer persona too? | open |

## D. Data, tenancy, and the demo app

| # | Question | Status |
|---|---|---|
| Q-D1 | Does **PGlite** support role switching and RLS policies well enough for tenant-leak tests? If not, fall back to Docker Postgres. | answered 2026-12-06: yes, with a non-superuser `app` role and `SET LOCAL ROLE app` plus `set_config('app.tenant_id', …, true)` per transaction. The default superuser bypasses RLS even when it is forced, so the app never queries as superuser. |
| Q-D2 | Where do realistic parity fixtures come from without proprietary data? Hand-authored from public royalty rules, plus edge cases. | answered: hand-authored, public sources only |
| Q-D3 | How do the learn stage and G5 get outcome data without real users? A synthetic traffic and event generator? | answered 2026-12-06 (user decision): yes. A synthetic traffic and event generator is a **POC requirement**, built in F18. It drives the Tier A canary, experiments, and the post-release assessment (doc 12 §10, doc 11 §3.1). Its output is labelled synthetic and never counted as evidence. |
| Q-D4 | What seed data size is needed to make the seeded performance defect realistic (doc 15 §7)? | open |

## E. Self-hosting (doc 18)

| # | Question | Status |
|---|---|---|
| Q-E1 | Where exactly is the kernel boundary? Is the agent runner kernel-protected? | open. Leaning yes for the budget enforcement code only. |
| Q-E2 | How does P18's second approval work with a single human? A 12-hour cooling-off, or a second reviewer such as the referrer? | open |
| Q-E3 | Is the initial benchmark (5 fixtures) enough? What is the policy for growing it? | partly answered: every escape adds a fixture |
| Q-E4 | Is a WIP limit of 1 factory and 1 demo-app change in build right, or is it too slow? | deferred until there is data |
| Q-E5 | When is a factory change "released": immediately after G4 plus the benchmark, or batched? | open |

## F. Process design

| # | Question | Status |
|---|---|---|
| Q-F1 | Do 7 council seats add value over 3–4 seats? Run the profile A/B on backlog item 2 (doc 05 §5). | deferred until there is data |
| Q-F2 | Are synthetic personas acceptable as discovery input, even when labelled as hypotheses? | open. The plan is to label them clearly and never count them as evidence. |
| Q-F3 | How much human labelling time for scorer calibration is affordable, given about 10 traces a week? | open |
| Q-F4 | Should G2 be skippable on consensus at L0, or always shown for the demo? | open. Leaning toward always shown in the demo. |
| Q-F5 | How should "human minutes" be measured: from gate page timing (approximate) or by self-report? Doc 13 says it must come from events. | answered: gate page timing, capped at 30 minutes per view |

## S. Scoring (doc 19)

| # | Question | Status |
|---|---|---|
| Q-S1 | Default models: RICE for demo-app and WSJF for factory. Right, or should we use one model everywhere for simpler comparisons? | open |
| Q-S2 | Reach source without real usage data: what seeded semantic numbers should the demo use, and how is that labelled? | open |
| Q-S3 | Weights for composite AI-era effort (default human minutes 0.5, USD 0.25, lead time 0.25). Calibrate after 3 changes. | deferred |
| Q-S4 | Kano without real interviews: is a synthetic "hypothesis" classification worth showing, or should Kano be demoed only as config? | open |

## G. Delivery Tier B (doc 15)

| # | Question | Status |
|---|---|---|
| Q-G1 | Forgejo or Gitea? Both are compatible. Pick by Actions runner maturity on arm64. | open |
| Q-G2 | Argo CD or plain `kubectl apply` from CI for the first iteration? | open. Leaning toward Argo CD, since its CLI is already installed. |
| Q-G3 | Is Tier B worth its cost (about 3 days) before the submission deadline (A4)? | open |

## H. Integrations

| # | Question | Status |
|---|---|---|
| Q-H1 | Is a Linear workspace available for a real adapter demo? The posting says "if it's not in Linear, it doesn't exist." | open |
| Q-H2 | Would ServiceMinder rather see GraphQL than REST in the demo app? (Their stack is GraphQL.) | open |

## I. Non-functional review (doc 12 §9)

| # | Question | Status |
|---|---|---|
| Q-I1 | Which privacy jurisdictions apply: GDPR, PIPEDA, CCPA/CPRA, Quebec Law 25? This needs legal confirmation. Until then the `privacy` pack treats all four as hypotheses. | open |
| Q-I2 | What are the real RPO and RTO values per data class? `company-os/nfr-baseline.md#rpo-rto` holds hypotheses only. | open |
| Q-I3 | Does git count as a backup for factory state (`work/`, `factory/releases/`)? Today it is one copy on one laptop. Is a bare mirror on another disk or remote enough? | open. Leaning no: git is history, not a backup. |
| Q-I4 | Should we add an axe check in verify, which needs a headless browser? Until then accessibility relies on token lint and the ux reviewer. | deferred until the QA validator has a headless browser |
| Q-I5 | Should a person's twin learn from other people's decisions (cross-person learning, for example how the CISO decided on similar `security` changes)? It may predict better, but it mixes people's judgment and widens whose data each twin processes. K0 uses only the person's own decisions (doc 04 §3.1, doc 12 §9.3). | open |
| Q-I6 | How long is twin data retained: the suggestions in `work/<id>/twins/`, the agreement telemetry, and the decision history a twin reads? What happens to it when a person withdraws consent or leaves? (doc 12 §9.3) | open |

## J. Release control: flags, canary, experiments (doc 12 §10)

| # | Question | Status |
|---|---|---|
| Q-J1 | Statistical method: fixed horizon only, or also a sequential method (for example mSPRT or group sequential) that allows early stopping? | open. Fixed horizon is the default. |
| Q-J2 | Do franchisor contracts allow experiments across their locations, and is franchisor consent needed before a location is randomized? | open |
| Q-J3 | How many locations give meaningful power at ServiceMinder's public scale (55+ brands, 2,300+ locations, company-os/PRODUCT.md), when the unit is the location and many brands are small? | open |
