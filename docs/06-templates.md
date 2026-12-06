# 06. Templates: configurable intent and artifact documents

## 1. Principle
Every document a human writes or an agent produces is rendered from a **template**. Templates are versioned Markdown files with frontmatter, and they can be edited in the control plane. A profile, or a single intent, selects which version each stage uses. Agents receive the template as their output contract, together with the JSON schema derived from it.

Changing the process ("our specs must now include a rollback plan") means editing a template, not code.

## 2. Template registry

| Template id | Filled by | Stage | Default file |
|---|---|---|---|
| `intent` | PM (human) | draft | `templates/intent.md` |
| `triage` | triage seat | intake | `templates/triage.md` |
| `plan` | planner seat | planning | `templates/plan.md` |
| `council-position` | each seat | council | `templates/council-position.md` |
| `council-log` | PM seat | council | `templates/council-log.md` |
| `decision-card` | engine | G2 | `templates/decision-card.md` |
| `openspec-proposal`, `openspec-design`, `openspec-tasks` | spec writer | spec | extend the OpenSpec defaults; see `templates/openspec-extensions.md` |
| `work-order` | spec writer | spec → build | `templates/work-order.md` (YAML, doc 12 §3) |
| `readiness-rubric` | verifier | spec | `templates/readiness-rubric.md` |
| `retro` | retro seat | retro | `templates/retro.md` |
| `handoff` | builder, validators | build, review | `templates/handoff.md` (doc 14 §3) |
| `theme`, `epic`, `bug` | PM (+ planner for epic features) | portfolio, draft, planning | `templates/theme.md`, `epic.md`, `bug.md` (doc 20) |
| `incident`, `postmortem`, `runbook` | engine + investigator + incident commander | incident lifecycle | `templates/incident.md`, `postmortem.md`, `runbook.md` (doc 21) |
| `scoring-card` | estimator seat + PM + engine | intake, G1, spec, G5 | `templates/scoring-card.md` (doc 19) |
| `review-finding` | reviewers | review | `templates/review-finding.md` |
| `acceptance` | engine + human | G4 | `templates/acceptance.md` |
| `decision-record` | PM seat | done | `templates/decision-record.md` |
| `experiment` | engine (numbers) + analytics seat + PM | spec, G3, learn, G5 | `templates/experiment.md` (doc 12 §10.3). One entry per experiment in `company-os/analytics/experiments.md`. |
| `outcome-review` | engine (numbers) + learn seat (explanation) + PM (decision) | learn, G5 | `templates/outcome-review.md` (doc 11 §3.1) |

## 3. Template file format

```markdown
---
id: intent
version: 2
description: Raw intent submitted by the PM
appliesTo: [draft]
fields:                       # drives the UI form and validation
  - { key: title, type: string, required: true }
  - { key: problem, type: markdown, required: true }
  - { key: who, type: enum, options: [franchisor, franchisee, office-staff, technician], multi: true }
  - { key: evidence, type: markdown, required: false }
  - { key: profile, type: profile-ref, default: standard }
requiredSections: [Problem, Who is affected, Evidence, Constraints, Out of scope]
---
# {{title}}
## Problem
{{problem}}
...
```

- `fields` generate the intent form in the UI and are validated before `submit`.
- `requiredSections` are checked by the engine on any agent-produced artifact. A missing section fails the stage, and the stage retries within its loop cap.
- The JSON schema for each seat's structured output is generated from `fields` together with a small per-seat schema in `seats/<seat>.schema.json`.

## 4. Versioning and editing
- Each edit in the UI saves a new version (`intent@3`). Old versions stay available for changes that pinned them.
- The UI shows a diff between versions.
- A change records the exact `id@version` it used for every artifact, which is part of the audit trail.
- Templates are files in git, so they can also be reviewed through normal code review.
- **Pre-K0 exception.** `intent@1` gained the labels `pii`, `security`, `ui`, and `perf` and the optional `experiment` field, and `review-finding@1` gained the reviewers `privacy` and `accessibility`, without a version bump, because no change had pinned them yet. `openspec-extensions@1` added `conditionalSections` (doc 12 §9, §10) without changing `requiredSections`.
- **Optional-field exception (2026-12-06).** `intent@1` gained the optional fields `job` (a job map ref, doc 10 §2.1) and `desiredOutcomes[]` (outcome IDs from that map) and an optional "Job and desired outcomes" section, without a version bump. Both are optional and outside `requiredSections`, so an intent that omits them, such as the running A1 change that pinned `intent@1`, validates exactly as before.
- **`incident@2`** (2026-12-06) added the required field `incidentType` (doc 21 §2.1) and shows it in the title line. `incident@1` had the same fields and sections without `incidentType`. No change had pinned `incident@1`.

### 4.1 Design systems are versioned artifacts

The two design systems are versioned like templates, so a UI change is built against a fixed look.

| Artifact | File | Profile key | Pinned as | Styles |
|---|---|---|---|---|
| Control plane design system | `DESIGN.md` | `templates.design` | `DESIGN.md@1` | control plane (doc 07) |
| Demo app design system | `demo-app/DESIGN.md` | `templates.design-demo-app` | `demo-app/DESIGN.md@1` | demo-app product UI (doc 08 §1.1) |
| Brand overlay, one per franchisor | `company-os/brands/<franchisor>.design.md` | none (tenant data, resolved at request time) | its `extends: demo-app/DESIGN.md@<version>` | one franchisor's color and typography tokens |

- The version is the `version` line in the file's frontmatter. The frontmatter is optional for designmd.ai readers, and the body stays plain Markdown.
- **Editing a design system is its own change** with the `ui` label, reviewed by the UX seat (doc 12 §9). The edit bumps `version`. It is never folded into a feature change.
- A running change keeps the design version it pinned at G1, like any template. The builder and the UX seat get that version in their context packs (`company-os/context/packs.yaml`, `design`).
- An overlay that `extends` a version older than the current base still resolves. The `accessibility.overlay` check re-runs against the new base when the base changes.

## 5. Template sets
A **template set** is a named bundle, such as "ServiceMinder default" or "Lightweight bugfix." Profiles reference a set, and individual entries can still be overridden. A set can later be imported from a team's existing Confluence or Notion templates through an adapter.
