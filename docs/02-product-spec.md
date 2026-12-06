# 02. Product spec: Intent-to-Ship POC

## Problem
In an AI-native team, the PM's bottleneck is no longer writing tickets. It is **framing the right problem, forcing the non-functional questions early, and owning correctness of what agents build**. Today that work happens in people's heads, in chat threads, and in ad-hoc prompts. It isn't repeatable, it isn't auditable, and cost isn't controlled.

## Goal
Show a repeatable, configurable, auditable process that takes one intent to shipped code, run locally, with:
- multi-agent discussion of functional and **non-functional** concerns: UX, architecture, performance, money correctness, tenancy, analytics
- a human in the loop at explicit, recorded gates
- deterministic control of stage, state, budget, and loop limits
- configuration per piece of work, covering cost, speed, depth, models, and quality of service
- configurable document templates

## Users
| User | Needs |
|---|---|
| **PM (primary)** | Submit intents, tune how much process each one gets, decide at gates, accept the results |
| Engineer | See specs and designs before build, challenge them, inspect gate failures |
| Stakeholder or reviewer | Board view of where every item is, and an audit trail of decisions |
| Hiring panel (meta) | A real, inspectable example of directing agents, with the failure modes designed around |

## Scope

### In scope
1. **Control plane web app**: kanban board, change detail view, gate pages, profile and template editors, integrations panel (stubs).
2. **Workflow engine**: a deterministic state machine with gates, loop caps, budget enforcement, and an append-only event log.
3. **PM factory**: intake, optional planning, council (fan-out plus moderated rounds), spec writer, readiness verifier.
4. **Build factory**: builder in a git worktree, deterministic gate, risk-routed reviewers, merge on acceptance.
5. **Work profiles** and **templates**, both configurable in the app and stored as files.
6. **Demo app**: a franchise-ops REST API with PGlite and a minimal web UI, grown only through the factories.
7. **Company OS**: shared context files that every agent reads.

### Out of scope for the POC
- Real Jira, Slack, or Linear integrations. The adapter interface and UI stubs are in scope.
- Multi-user authentication. The approver name is a free-text field.
- Cloud deployment, and local models.
- Loom or any vector memory.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-1 | A PM can create an intent from a selected **intent template**, with a selected **work profile**. Profile fields can be overridden per intent. |
| FR-2 | Every change has exactly one current **state**, visible on the board. Every transition is recorded as an event with actor, time, and cost. |
| FR-3 | Only the workflow engine can change state. Agents produce artifacts. They cannot declare a stage done. |
| FR-4 | Intake classifies each change (feature, bug, refactor, or spike), estimates complexity and risk, attaches labels such as `money` and `tenancy`, and **forecasts cost** before G1. |
| FR-5 | **Planning** is optional, enabled per profile or intent. It can split an intent into ordered child changes. |
| FR-6 | The **council** runs round 1 as a parallel fan-out of independent positions, then up to N moderated rounds. Only seats with open objections speak. It stops early on consensus. |
| FR-7 | Unresolved disagreements are surfaced at **G2** as explicit decision items. The human picks an option or writes their own. |
| FR-8 | The spec writer produces an OpenSpec change. A readiness verifier scores it against a rubric, and failing specs loop back up to a cap. |
| FR-9 | **G3, spec freeze**: the human approves the spec, design, and tasks before any build starts. |
| FR-10 | The builder implements in an isolated git worktree. The **deterministic gate** runs tests, parity fixtures, tenant-leak tests, and lint. Failures loop back to the builder up to a cap. |
| FR-11 | Reviewers are selected by labels and risk. Blocking findings loop back to the builder. |
| FR-12 | **G4, acceptance**: the human checks the result against the spec scenarios. On approval the worktree is merged, the OpenSpec change is archived, and a decision record is written. |
| FR-13 | **Budget**: each change has a USD and token budget. When the configured threshold is reached, the engine either pauses or degrades, depending on the profile. |
| FR-14 | Templates for intents and all artifacts can be listed, viewed, edited, and versioned in the app. Agents receive the selected template version. |
| FR-15 | An integrations panel shows the configured adapters. The local kanban board is active. Jira, Linear, and Slack are shown as "not connected," with a description of what each would sync. |
| FR-16 | Any non-gate stage can be re-run, and the orchestrator resumes from on-disk state after a crash. |

## Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-1 | Local-only runtime. Tier A: one `npm install`, with no Docker. Tier B (optional full delivery path, doc 15): Docker via Colima, set up with one `make stack-up`. |
| NFR-2 | All state in plain files (JSON and Markdown) under git, readable without the app. |
| NFR-3 | Each agent call gets a fresh context containing only the files it needs. Target context is under 60k tokens per call. |
| NFR-4 | Every agent call records model, tokens, cost, duration, and outcome. |
| NFR-5 | Policy rules (doc 04 §4) cannot be overridden by profiles or agents. |
| NFR-6 | The board refreshes within 2 seconds of a state change, using SSE or polling. |
| NFR-7 | Secrets never enter prompts or artifacts. A diff scan in the deterministic gate enforces this. |

## Success metrics (for the POC itself; factory metrics are defined in doc 13)
- Backlog items 1 through 3 shipped end to end through every gate, with zero manual code edits.
- 100% of transitions are present in the event log, with cost attributed.
- At least one documented case where a gate (deterministic, verifier, or human) caught plausible-but-wrong output.
- Actual versus forecast cost per change is reported, with a target within ±50%.
- Total cost for items 0–3 is reported, with a target under $40.

## Acceptance (POC done when)
- A reviewer can clone the repo, run `npm install && npm run control-plane`, and see the board with the completed changes and their full audit trail.
- A walkthrough of one change shows every artifact: intent, council log, G2 decisions, spec, gate results, reviews, acceptance, and decision record.
