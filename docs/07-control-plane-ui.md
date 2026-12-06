# 07. Control plane UI

A small local web app (`localhost:4400`) with no build step: a static HTML, CSS, and JS front end, served together with a REST and SSE API by the engine.

**Look and feel.** The control plane is styled only from the tokens in [DESIGN.md](../DESIGN.md), its design system. Factory changes that touch the UI pin `templates.design` (for example `DESIGN.md@1`, doc 06 §4.1) and carry the `ui` label, so the token lint and the UX reviewer apply (doc 12 §9). The demo app has its own design system, `demo-app/DESIGN.md` (doc 08 §1.1). The control plane never uses brand overlays.

## 1. Screens

### Board (home)
- Columns: **Inbox · Intake · Planning · Discussion · Needs decision · Spec · Build · Review · Done · Blocked**
- Each card shows the title, the current state chip, labels (`money`, `tenancy`), profile, **cost spent vs budget** as a bar, loop counters, time in state, and an SLA highlight.
- "Needs decision" collects every open gate (G1–G4), with a badge for the gate type.
- Filters: label, profile, gate type, parent/child.
- Live updates via SSE.
- A banner above the board: *"Board shown: local. Work can be mirrored to Jira, Linear, or Slack via adapters (see Integrations)."*

### Change detail
- A timeline of the event log: state transitions, agent calls with model, tokens, cost, and duration, and gate decisions.
- Artifact tabs: Intent · Triage · Plan · Council (positions per seat and the log) · Spec (proposal, design, delta specs, tasks) · Gate results · Reviews · Acceptance · Decision record.
- A state-machine strip that highlights where the change is now and where it has been.
- Actions: re-run the current agent stage, raise the budget, resume from blocked.

### Gate pages
| Gate | Layout |
|---|---|
| G1 | Problem statement, triage labels, cost forecast range, profile editor (inline overrides) → Approve / Revise / Reject |
| G2 | One card per open item: options side by side, the seat holding each option and its argument, and a "custom" option → Decide all |
| G3 | Spec reader with a readiness score and gaps, events and metrics checklist → Approve / Revise with notes |
| G4 | Scenario checklist (tick each one), gate results, review findings, diff stats, cost actual vs forecast → Accept / Reject to build or spec |

Every gate requires an approver name and allows notes.

### New intent
- Pick an intent template, which renders the form from template `fields`.
- Pick a profile, with an optional override panel that shows the changed fields.
- Live cost forecast as the profile changes.

### Profiles
List, view, edit, and duplicate presets, with a JSON or form editor. Policy-bounded fields show their hard limits.

### Templates
List the registry and edit Markdown and frontmatter, with a version history, diffs, and template sets. The two design systems appear here as versioned artifacts too. Saving an edit to one opens a `ui` change rather than writing the file (doc 06 §4.1).

### Integrations
| Adapter | Status | Would do |
|---|---|---|
| Local kanban | **active** | The board in this app |
| Linear | not connected | Mirror changes as issues, map states to the workflow, take gate approvals via a label |
| Jira | not connected | Same, via issue transitions, with specs and decision records sent to Confluence |
| Slack | not connected | Post a message when a gate opens, approve with a link or reaction, send a digest of blocked items |
| GitHub | not connected | Open a PR on G4 accept and link checks |

## 2. API (control plane ↔ engine)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/changes` | Board data |
| GET | `/api/changes/:id` | State, artifacts index, events |
| POST | `/api/changes` | Create a draft from a template and profile |
| POST | `/api/changes/:id/submit` | draft → intake |
| POST | `/api/changes/:id/gates/:gate` | Record a decision `{decision, approver, notes, choices?}` |
| POST | `/api/changes/:id/actions/:action` | `rerun`, `resume`, `raise-budget` |
| GET | `/api/changes/:id/artifacts/:path` | Raw artifact |
| GET/PUT | `/api/profiles[/:id]` | Profiles |
| GET/PUT | `/api/templates[/:id]` | Templates; PUT creates a new version |
| GET | `/api/adapters` | Integrations status |
| GET | `/api/stream` | SSE stream of events |

## 3. The control plane's own event tracking

> The full event contract and the metrics derived from it are in [doc 13](13-metrics.md) §4. This section is the summary.

The control plane uses its own event taxonomy, which is a small example of "design event tracking from scratch":

`change.created`, `change.transitioned`, `gate.opened`, `gate.decided`, `agent.call.completed`, `budget.threshold`, `budget.degraded`, `loop.capped`, `sla.breached`.

Each event has the common properties `change_id`, `profile`, `labels`, `state`, `actor`, and `ts`. From these the POC derives cycle time per stage, human wait time per gate, cost per change, defects caught per gate, and forecast accuracy.
