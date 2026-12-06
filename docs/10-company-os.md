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
| Personas and jobs-to-be-done | `customers/personas/*.md` (franchisor, franchisee owner, office staff, technician) | UX seat grounding, and synthetic-persona prompts clearly labelled as hypotheses |
| Customer interview notes | `customers/interviews/YYYY-MM-DD-*.md` | The evidence behind intents |
| Insight log | `customers/insights.md` | Atomic, linked insights (one claim, one source each) |
| Feedback and request clusters | `customers/requests.md` | Finds "the pattern behind the request" |
| Competitor notes | `market/competitors/*.md` | Context for positioning and parity |
| Segment and vertical notes | `market/verticals/*.md` (cleaning, roofing, pest control, …) | Each vertical has different workflow rules |

### Domain knowledge (ServiceMinder-specific, highest value)
| Element | File | Why |
|---|---|---|
| Glossary | `domain/glossary.md` | Royalty, rollup, territory, unit, portfolio, Item 19, deposit |
| Business rules | `domain/rules/*.md` (royalty math, rounding, tax, locked periods, territory exclusivity) | Stops agents from guessing domain rules, the #1 cause of plausible-but-wrong output |
| Money-touching workflows | `domain/money.md` | Payments, invoicing, tax, and scheduling edge cases |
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
For the demo, a minimal set seeded from public research only: `constitution.md` (immutable principles, doc 16 §4), `INDEX.md`, `strategy/vision.md`, `strategy/non-goals.md`, `customers/personas/` (4 files), `domain/glossary.md`, `domain/rules/royalty.md`, `domain/rules/tenancy.md`, `domain/money.md`, `CONSTRAINTS.md`, `nfr-baseline.md`, `analytics/event-taxonomy.md`, `process/dor.md`, `process/dod.md`, `process/ai-failure-modes.md`, and `decisions/` (empty).
