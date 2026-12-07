# 10. Company OS: shared context for the team and the agents

The posting asks the PM to "build and maintain the product context, decision records, and templates that both the team and our agents depend on." The Company OS is that context, as plain Markdown in git. It is readable by people in Obsidian (or any editor) and by agents as files.

## 1. Form: an Obsidian vault in the GitHub repo

- `company-os/` **is** an Obsidian vault: plain Markdown, `[[wikilinks]]`, frontmatter properties, and an optional `.obsidian/` config committed without workspace files.
- People browse it with Obsidian's graph, backlinks, and Dataview. Agents read the same files.
- It lives in git, so every change to context is reviewed, attributed, and diffable. The factory can propose context edits as part of a change. The **retro** stage does this (doc 11).
- Frontmatter makes it queryable. For example: `type: decision`, `status: accepted`, `owner`, `review-by`, `applies-to: [royalty, invoicing]`, `source: <link>`.
- Agents get a **context index** (`company-os/INDEX.md`), the BMAD-FKS idea. Each seat declares which areas it reads (doc 03 §4), so no agent loads the whole vault.

Options for later: sync the vault with Notion or Confluence through an adapter. Loom adds code-linked memories, flagged when the referenced code changes, and versioned facts.

## 2. Elements (PM perspective)

### Strategy and direction
| Element | File | Why agents and people need it |
|---|---|---|
| Product vision and strategy | `strategy/vision.md` | Lets the council judge whether an intent fits the direction |
| Bets and outcomes, OKR-style | `strategy/bets.md` | Ties each change to an outcome, not to throughput |
| Now / Next / Later roadmap | `strategy/roadmap.md` | Gives the planner the ordering context |
| Non-goals | `strategy/non-goals.md` | The cheapest guardrail against scope creep |
| Pricing and packaging | `strategy/pricing.md` | Shows who pays for a feature, and whether it is gated |

### Customer and market
| Element | File | Why |
|---|---|---|
| Personas | `customers/personas/*.md` (franchisor, franchisee owner, office staff, technician, end customer) | UX seat grounding, and synthetic-persona prompts clearly labelled as hypotheses |
| Job maps (jobs to be done) | `customers/jobs/*.md` | PM and UX framing, desired outcomes measured at G5. Owned by §2.1. |
| Brand overlays | `brands/<franchisor>.design.md` | Per-franchisor color and typography tokens for the demo app (doc 08 §1.1) |
| Customer interview notes | `customers/interviews/YYYY-MM-DD-*.md` | The evidence behind intents |
| Insight log | `customers/insights.md` | Atomic, linked insights (one claim, one source each) |
| Feedback and request clusters | `customers/requests.md` | Finds "the pattern behind the request" |
| Competitor notes | `market/competitors/*.md` | Context for positioning and parity |
| Segment and vertical notes | `market/verticals/*.md` (cleaning, roofing, pest control, …) | Each vertical has different workflow rules |

### 2.1 Job maps (owner section)

A **job map** describes one job a persona is trying to get done, in the structure of Ulwick's Outcome-Driven Innovation: the job statement, the universal job steps, and the desired outcomes. We use the structure now and defer the numbers.

| Part | Rule |
|---|---|
| File | `company-os/customers/jobs/<persona>-<job>.md`, frontmatter `type: job-map`, `id: job.<persona>.<job>`, `persona`, `owner`, `source`, `reviewBy`, `status`, `confidence` |
| Job steps | The eight steps **define, locate, prepare, confirm, execute, monitor, modify, conclude**. Each step cites a public URL or a company-os file where it is grounded, or says `hypothesis`. |
| Desired outcomes | 3–6 per job, IDs `job.<persona>.<job>.oN`, phrased "Minimize the time it takes to …" or "Minimize the likelihood of …" |
| Metric link | Each outcome names a semantic metric ID from `company-os/semantic/metrics.yaml` where one fits, otherwise `metric: none yet`. A new metric is added through a change (doc 17 S1). |
| Confidence | Every map is `confidence: hypothesis` until real interviews happen. Maps are never cited as evidence (Q-F2). |
| Numbers | Importance and satisfaction are not collected. The Opportunity Score model (doc 19 §3.1) stays disabled until a real survey data source exists. |

**Seed maps (all hypotheses):**

| Persona | Job | File | Demo backlog |
|---|---|---|---|
| franchisor | close a royalty period | `franchisor-close-royalty-period.md` | A3, A4 |
| franchisor | see network performance | `franchisor-see-network-performance.md` | A5, A6 |
| franchisee owner | get paid for a completed job | `franchisee-owner-get-paid.md` | A2 |
| office staff | schedule and dispatch a job | `office-staff-schedule-and-dispatch.md` | A2, A5 (mostly real-product context) |
| technician | complete a job on site | `technician-complete-job-on-site.md` | A2 (API edge states only) |

**How a map is used.** An intent may reference a map in its optional `job` field and list the outcomes it targets in `desiredOutcomes[]` (`templates/intent.md`). The PM and UX seats ground their framing in that map (`seats/pm.md`, `company-os/context/packs.yaml`). The spec's success metric names the outcomes' semantic IDs, and the post-release assessment measures them at G5 (doc 11 §3.1). That closes the loop job → intent → spec → release → outcome.

### 2.2 Org chart and digital twins (owner section)

The factory learns about the humans who decide at its gates. The org chart says who they are and which gates they own. A digital twin per person predicts what that person would decide, from their own past gate decisions, and shows it as a suggestion. Twins advise and never decide (P28, doc 04 §3.1).

| Part | Rule |
|---|---|
| File | `company-os/org/people.json` (the data, read by the engine) and `company-os/org/ORG.md` (the human view, with the chart) |
| People | 10 people. Only Alex ze PM (alias `PM-ABC`, the user acting as PM) is real. The other 9 are **synthetic**: invented for the demo, with no decision history, and never counted as evidence. |
| `owns` | `{gates, labels?, targets?}`. A person owns a gate for a change when `owns.gates` includes it and either `owns.targets` includes the change's target or `owns.labels` intersects its labels. The gate brief lists the owners. K0 does not enforce this. |
| `twin.consent` | Per person. No consent, no twin. SWEs have `consent: false` in the seed. |
| Twin inputs | Only factory decision records: that person's gate decisions in `work/*/gates/` and their PM notes in `work/*/pm-notes.json`. No chat, email, or meeting ingestion in K0 ([DEFERRED](DEFERRED.md)). |
| Twin output | `work/<id>/twins/<gate>-<n>.json`: predicted decision, rationale, confidence 0–1, cited past decisions. An owner with no history gets "twin: no history yet" and no model call. |
| Privacy | Modelling an employee is profiling. Consent, visibility to the person, data limits, and the advisory-only rule are in `policies/privacy.md` and doc 12 §9.3. |
| Evidence | Twin agreement with the human (DiagMtrc28, doc 13 §3) is the only evidence that could ever justify delegation. Delegation is deferred (F19). |

The org chart is a POC stand-in. A real HR or directory source is deferred.

### Domain knowledge (ServiceMinder-specific, highest value)
| Element | File | Why |
|---|---|---|
| Glossary | `domain/glossary.md` | Royalty, rollup, territory, unit, portfolio, Item 19, deposit |
| Business rules | `domain/rules/*.md` (royalty math, rounding, tax, locked periods, territory exclusivity) | Stops agents from guessing domain rules, the #1 cause of plausible-but-wrong output |
| Money-touching workflows | `domain/money.md` | Payments, invoicing, tax, and scheduling edge cases |
| API conventions | `domain/api-conventions.md` | JSON key case (`api.case`: API camelCase, DB columns and event properties snake_case), error body, 404-not-403 for tenancy, route registration and `listRoutes()` coverage. Sourced from the built A1 code; the architect, spec-writer and reviewer packs include it, and the spec-time `api-case` check enforces `api.case` (doc 03 §4) |
| Legacy behavior notes | `domain/legacy/*.md` | For rewrite parity: what the old system does, including bugs that customers depend on |
| Data dictionary | `domain/data-dictionary.md` | Consistent fields across locations, the prerequisite for AI |

### Product delivery
| Element | File | Why |
|---|---|---|
| Decision records (product and architecture) | `decisions/NNNN-*.md` | Why things are the way they are. Written automatically at `done`. |
| Constraints and NFR baseline | `CONSTRAINTS.md`, `nfr-baseline.md` | Tenancy, performance budgets, audit, mobile and offline |
| Definition of Ready / Done | `process/dor.md`, `process/dod.md` | Feeds the readiness rubric and the acceptance template |
| Event taxonomy and metrics catalog | `analytics/event-taxonomy.md`, `analytics/metrics.md` | One naming convention, one metric definition each |
| Experiment log | `analytics/experiments.md` | Hypothesis, metric, result, decision (`templates/experiment.md`, doc 12 §10.3) |
| Release notes | `releases/*.md` | Generated at `done`, edited by the PM |
| Known failure modes of AI | `process/ai-failure-modes.md` | Lessons from retros; the skeptic reads it |
| Eval and acceptance library | `process/evals/*.md` | Reusable acceptance checks per domain area |

### Team operating system
| Element | File | Why |
|---|---|---|
| Org chart and gate ownership | `org/people.json`, `org/ORG.md` (§2.2) | Who is asked at which gate, and who has a digital twin |
| Team charter, RACI, decision rights | `team/charter.md` | Who approves which gate |
| Rituals | `team/rituals.md` | Async-first: written updates, decision meetings only |
| Stakeholder map | `team/stakeholders.md` | Who to consult per area (finance for royalties, …) |
| Onboarding path | `team/onboarding.md` | How a new PM, engineer, or agent ramps up; addresses "knowledge goes with people" |

## 3. Hygiene rules
- Every file has `owner` and `review-by`. A weekly agent job flags stale files to the owner.
- One claim, one source: insights and rules link to evidence.
- Agents may **propose** edits to company-os only through a change, which goes through the normal review. They never write to it directly.
- Contradiction check: a periodic agent pass compares the rules, decisions, and specs and flags conflicts. This is the traceability lesson from the BMAD article.

## 4. POC seed (what we actually create)
For the demo, a minimal set seeded from public research only: `constitution.md` (immutable principles, doc 16 §4), `INDEX.md`, `strategy/vision.md`, `strategy/non-goals.md`, `customers/personas/` (5 files), `customers/jobs/` (5 job maps, §2.1), `org/people.json` and `org/ORG.md` (10 people, 9 synthetic, §2.2), `brands/` (1 synthetic overlay), `domain/glossary.md`, `domain/rules/royalty.md`, `domain/rules/tenancy.md`, `domain/money.md`, `domain/api-conventions.md` (added after A9, sourced from the A1 code), `CONSTRAINTS.md`, `nfr-baseline.md`, `analytics/event-taxonomy.md`, `process/dor.md`, `process/dod.md`, `process/ai-failure-modes.md`, and `decisions/` (empty).
