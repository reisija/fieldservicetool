# 03. Architecture and design

## 1. Component view

```mermaid
flowchart TD
  CP["Control plane (web, localhost:4400)<br/>Kanban board · Change detail · Gate pages · Profiles · Templates · Integrations"]
  WE["Workflow engine (Node)<br/>state machine · policy rules · budget ledger · event log · scheduler · adapters"]
  PMF["PM factory<br/>intake · planning · council · spec · readiness"]
  BF["Build factory<br/>builder · reviewers (git worktree)"]
  GR["Gate runner<br/>tests · parity · tenancy · lint · secret scan"]
  AR["Agent runner<br/>(claude -p, one fresh process per agent call)"]
  FILES["files: company-os/ · templates/ · profiles/ · work/&lt;id&gt;/ · openspec/ · demo-app/"]
  WE -- "REST + SSE" --> CP
  CP -- "gate decisions, new intents" --> WE
  WE -- "stage handlers" --> PMF
  WE -- "stage handlers" --> BF
  WE -- "deterministic checks" --> GR
  PMF --> AR
  BF --> AR
  AR --> FILES
```

## 2. Repository layout (target)

```
serviceminder-pm-poc/
  company-os/            PRODUCT.md, personas/, glossary.md, nfr-baseline.md,
                         event-taxonomy.md, CONSTRAINTS.md, decisions/
  templates/             intent, council position, decision record, readiness rubric, ...
  profiles/              fast.json, standard.json, thorough.json
  seats/                 one prompt file per agent role
  work/<id>/             state.json, events.jsonl, intent.md, council/, gates/, build/
  openspec/              specs/ and changes/ (managed by the OpenSpec CLI)
  engine/                state machine, policies, budget, runner, stage handlers
  control-plane/         web server and static UI
  demo-app/              franchise-ops REST API, PGlite, web UI, tests, parity fixtures
```

## 3. Key design decisions

| # | Decision | Rationale | Alternative rejected |
|---|---|---|---|
| DesDcsn1 | The orchestrator is **Node code**, not an LLM | Deterministic gates, loop caps, and budgets, plus resumability and auditability. This matches ServiceMinder's requirement that gates block bad releases. | A Claude session orchestrating subagents. Nesting is impossible, and control flow is non-deterministic. |
| DesDcsn2 | **One `claude -p` process per agent call** | Fresh context per call (the context-rot lesson). Model, budget, and tools are set per seat. | Long-lived agent sessions |
| DesDcsn3 | **Structured outputs** via `--json-schema` for positions, verdicts, and triage | The engine parses typed data instead of prose | Regex-parsing markdown |
| DesDcsn4 | **Files as the database** for workflow state | Transparent, diffable, and survives crashes | SQLite. It may be added later as an index. |
| DesDcsn5 | **OpenSpec** as the spec format | Standard, agent-friendly, and supports delta specs | A custom PRD format |
| DesDcsn6 | Demo app uses **REST + PGlite** | Local, no Docker, and real Postgres row-level security | GraphQL. It matches their stack but costs more setup. The mismatch is noted in the write-up. |
| DesDcsn7 | **Adapters** for task and chat tools behind one interface | Jira, Slack, and Linear can be added later without touching the engine | Hard-coded kanban |
| DesDcsn8 | Templates and profiles are **versioned files** editable in the UI | Process configuration is reviewable in git | Configuration in code |

## 4. Agent runner

Each agent call:

```
claude -p "<rendered prompt>"
  --model <resolved model>          # from profile routing (doc 05)
  --fallback-model <fallback>
  --output-format json              # returns result + usage + total_cost_usd
  --json-schema <schema for seat>   # typed output
  --max-budget-usd <per-call cap>   # hard per-call ceiling
  --allowedTools <seat allowlist>   # council: Read/Grep/Glob only; builder: + Edit/Write/Bash(npm test…)
  --permission-mode <seat mode>     # council: default read-only; builder: acceptEdits inside worktree
  --no-session-persistence
  (cwd = work dir or worktree)
```

The prompt is assembled from:
1. the seat prompt (`seats/<seat>.md`)
2. the template the seat must fill (`templates/...@version`)
3. the context pack: the specific `company-os/` files the seat declares, the intent, and the prior artifacts the stage needs
4. the output contract (the JSON schema)

The runner records model, input and output tokens, cost, duration, exit status, and a hash of the prompt to `events.jsonl`. It also debits the change's budget ledger.

### Seats and default models

| Seat | Default model | Reads | Output |
|---|---|---|---|
| Triage | opus | intent, company-os/PRODUCT.md | classification, complexity, risk labels, cost forecast |
| Planner (optional) | opus | intent, backlog, decisions/ | slices, ordering, child intents |
| PM | opus | everything in the change | problem framing, scope, success metric, synthesis |
| UX | opus | personas, job maps, pinned design system (`DESIGN.md` or `demo-app/DESIGN.md` plus brand overlays), `policies/accessibility.md`, intent | flows, edge states, mobile and offline concerns |
| Architect | opus | CONSTRAINTS, decisions, `domain/api-conventions.md`, code index | data model, interfaces (citing `api.*` rule IDs), cost/ease trade-offs, migration |
| Performance / NFR | opus | nfr-baseline, `policies/performance.md`, `policies/resilience.md` | latency, scale, RPO/RTO, backup and rollback, audit, observability requirements |
| Money-correctness | opus | glossary, `domain/money.md`, royalty rules, semantic metrics. Never `demo-app/legacy/` (P9; the runner denies it) | rounding, tax, locked periods, reconciliation cases |
| Privacy (label `pii`; in K0 only when listed, P23 deferred) | opus | nfr-baseline `#privacy`, `policies/privacy.md`, semantic entities | data inventory, purpose and lawful basis, retention, DSAR, consent, residency (doc 12 §9) |
| Security (label `security`; in K0 only when listed, P23 deferred) | opus | `policies/security.md`, `owasp-api`, CONSTRAINTS | STRIDE-lite threat model, authorization, dependency and secret risks (doc 12 §9) |
| Analytics | opus | event-taxonomy, semantic metrics, job maps | events, properties, naming, success metrics, experiment pre-registration (P26), flags (P25) |
| Skeptic | opus | all positions | failure modes, plausible-but-wrong risks, missing scenarios |
| Spec writer | opus | council outcome, G2 decisions, `domain/api-conventions.md`, existing frozen acceptance tests the change likely touches | OpenSpec change; readiness `gaps` and `contractRisks` |
| Readiness verifier | opus | spec, rubric | score and gaps |
| Builder | opus (profile tier) | spec, tasks, code | code and tests in a worktree |
| Reviewers (by risk and label): code, qa, security, privacy, tenancy, money, ux, accessibility, architecture, performance, skeptic | opus | diff, spec, the label's policy pack, `domain/api-conventions.md` | findings (blocking or non-blocking). P2 and P23 make the label's reviewer mandatory. |
| Recovery (optional) | opus | legacy notes, legacy code and fixtures | recovered intent and business rules (doc 12 §6) |
| Clarifier | opus (skeptic seat, clarify brief) | proposal, delta specs, glossary | ambiguities, answered with citations or raised as PM questions (doc 16 §3) |
| Validator | opus (never the builder's model) | scenarios, API, existing tests | validation contract: acceptance checks that must fail first (doc 14 §1) |
| QA validator | opus | running app, scenarios | user-path evidence: api-traces, screenshots (doc 14 §2) |
| Twin (per gate owner with consent and history) | opus | that person's past gate decisions and PM notes only, plus the current gate brief | predicted decision, rationale, confidence 0–1, cited decisions. Advisory only (P28, doc 04 §3.1). |
| Retro | opus | change audit and telemetry, gate results | tuning proposals (doc 11) |
| Learn (optional) | opus | outcome metrics | success-metric verdict for G5 |
| Trace scorers | opus (≠ author) | sampled traces | pass/fail per dimension (doc 13 §6) |

**Models in K0.** Every default above is `opus`: all profiles are Opus-only (tiers all `opus`, allowlist `[opus]`, doc 05 §2). Routing seats to other models is a configuration option that is not in use ([DEFERRED](DEFERRED.md) §1). Where a row says ≠ author or ≠ builder, K0 meets it by seat lineage (P8), since builder and reviewer share one model.

Each seat gets its context through the context broker (`context_pack`, doc 17 §4), not through raw file lists.

In K0, a profile's `council.seats` IDs map one to one to prompt files: `pm`, `architect`, `skeptic`, `ux`, `analytics`, `nfr` (performance/NFR), `money` (money-correctness), `privacy`, `security` (`seats/<id>.md`). Every listed seat runs. A listed seat with no prompt, or one that is not a council seat, blocks the change with an `error:` reason instead of being dropped. K0 has no broker yet, so council seats share one pack (constitution, PRODUCT.md, intent, triage) and read the `company-os/` files their prompt names with read-only tools. The label-driven seats of P23 are not wired yet ([DEFERRED](DEFERRED.md)).

**K0 spec-time guards (hand-built).** Three inputs are packed in code (`engine/orchestrator/stages.ts`), not by the broker:
- **API conventions.** The architect, spec-writer and reviewer packs include [`company-os/domain/api-conventions.md`](../company-os/domain/api-conventions.md) (rules `api.case`, `api.errors`, `api.tenancy-404`, `api.routes`, ...).
- **Frozen tests.** The spec-writer pack includes the existing acceptance tests in the target that the change likely touches: tests that assert on `listRoutes`/route sets first, then tests importing a module named in the triage or council text, then tests importing `src/server.ts` or `src/db.ts`. The change's own tests are excluded; at most 8 files, 120 lines each.
- **`api-case` check.** After the spec writer returns, a deterministic scan of the acceptance test code and delta specs flags snake_case JSON keys (property access, object keys, `Object.keys` key lists, `{a_b, ...}` key lists in prose). SQL and DB-schema lines, DB-row variables, and analytics event payloads (snake_case by design) are excluded. A hit sets readiness to 0 with an `api.case: ...` gap, like a failed OpenSpec validation or must-fail-first contract.

## 5. Council protocol

1. **Round 1, fan-out.** All active seats run in parallel on the same context pack. Each returns `{position, concerns[], proposals[], objections[], confidence}` and cannot see the others.
2. **Synthesis.** The PM seat merges the positions into a council log, `agreed[]` plus `open[]`. Each open item names its options and the seats that hold them. Each agreed item is `{text, origin, costHint?}`: `origin: intent` if the intent asks for it, `added` if the council grew the scope, and added items carry a short `costHint` (`+1 table, +3 tests`). Council logs written before this hold plain strings; readers accept both.
3. **Rounds 2–N, moderated.** Only seats with open objections are re-invoked. They see the log and the specific open items. The round ends when `open[]` is empty (consensus) or the round cap is reached.
4. **Escalation.** Remaining `open[]` items become G2 decision cards for the human.

## 6. Adapter interface (task, chat, and docs tools)

```
interface WorkAdapter {
  id: "local-kanban" | "jira" | "linear" | "slack" | ...
  capabilities: ("board" | "notify" | "gate-approval" | "docs")[]
  onTransition(change, from, to): Promise<void>     // mirror state to the tool
  onGateOpened(change, gate): Promise<void>         // e.g. Slack message with approve link
  pollGateDecisions?(): Promise<GateDecision[]>     // e.g. Jira transition, Slack reaction
}
```
In the POC, only `local-kanban` is implemented. The others are documented stubs shown in the UI.

## 7. Storage formats

- `work/<id>/state.json`: current state, profile snapshot, labels, loop counters, budget ledger, links to artifacts.
- **Superseded by doc 14 §8.** Three stores instead of one `events.jsonl`:
  - `work/<id>/audit.jsonl`: decisions, transitions, waivers, policy violations. Append-only and hash-chained.
  - `work/<id>/telemetry.jsonl`: the doc 13 §4 metric events.
  - `work/<id>/traces/<call>.json`: a full record of each agent call.
- `work/<id>/gates/G<n>.json`: decision, approver, timestamp, notes, and the chosen options for G2.
