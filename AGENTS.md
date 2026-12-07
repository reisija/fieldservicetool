# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor, and others) working in this repo. Humans should start with [README.md](README.md).

## What this repo is

**Intent-to-Ship**: a local proof of concept of an AI-native PM workflow, written as a proposal for ServiceMinder. A deterministic engine moves a change from intent to shipped code through agent stages and human gates (G1–G5).

**Current state: the K0 kernel exists.** It was hand-built by design (doc 18 §1): the engine (`engine/`), seat prompts (`seats/`), the benchmark and negative controls (`bench/`, `engine/negative-controls.test.ts`), profile presets (`profiles/`), and the demo-app seed with its parity oracle (`demo-app/`). The control plane, Tier B, and most of the factory backlog are still design only. The first live change (A1) is done and merged; its record is under `work/A1-tenancy/`. Git is local only (no remote, no push). [IMPLEMENTATION-STATUS](docs/IMPLEMENTATION-STATUS.md) is the source of truth for what exists, and [DEFERRED](docs/DEFERRED.md) for what was intentionally left out.

## Layout

| Path | Contents |
|---|---|
| `README.md` | Pitch, flow, doc map. The entry point for reviewers. |
| `docs/NN-*.md` | Numbered design docs, 00–22. Doc 00 is the whole design in one place. |
| `docs/IMPLEMENTATION-STATUS.md` | What is built, plus the cost ledger |
| `docs/OPEN-QUESTIONS.md` | Unresolved decisions, each `open`, `answered`, or `deferred` |
| `docs/GLOSSARY.md` | Domain, factory, and metric terms |
| `templates/*.md` | Versioned artifact templates: YAML frontmatter (`id`, `version`, `fields`, `requiredSections`) plus a `{{field}}` body |
| `deck/intent-to-ship.md` | Marp slide deck |
| `docs/DEFERRED.md` | Every intentionally deferred item: why, the trigger to revisit, owner doc, backlog ID |
| `DESIGN.md` | Visual design system for the control plane UI ([designmd.ai](https://designmd.ai/) format), versioned (`DESIGN.md@1`). Read it before writing any control-plane HTML or CSS. |
| `demo-app/DESIGN.md` | Design system for the demo app's product UI, versioned (`demo-app/DESIGN.md@1`). Read it before writing any demo-app HTML or CSS. Per-franchisor brand overlays live in `company-os/brands/` and may override only color and typography tokens (doc 08 §1.1). |
| `engine/` | K0 workflow engine, runner, gate runner, CLI (`engine/cli.ts`) |
| `seats/` | Seat prompts (`*.md`), renderer, and output schemas |
| `bench/` | Factory benchmark: 5 fixtures with planted defects |
| `profiles/` | Profile presets `fast`, `standard`, `thorough` (JSON) |
| `company-os/` | The Company OS vault (doc 10), including personas, job maps (`customers/jobs/`), the org chart (`org/`, 9 of 10 people synthetic), and the semantic layer |
| `demo-app/` | The demo app seed, gate scripts, and `legacy/` parity oracle |
| `backlog/`, `work/` | Intent files not yet submitted, and per-change state, audit, and telemetry |
| `.claude/skills/new-intent/` | Claude Code skill: draft an intent and walk it through the pipeline (README "Run a change") |

Still planned (doc 09, doc 18 §1): `control-plane/`, `openspec/`, `factory/releases/`.

## Sources of truth

Several facts are repeated across docs. Edit the owning doc first, then update every copy in the same change.

| Fact | Owner | Copies to keep in sync |
|---|---|---|
| States, transitions, policy rules P1–P28 | doc 04 | README, doc 00, GLOSSARY, doc 09 |
| Backlog order (K0, F1–F18, A0–A10) | doc 18 §4 | doc 09, IMPLEMENTATION-STATUS |
| Profiles and presets | doc 05 | README "Configurable per intent", doc 00 |
| Metrics (M1–M12, north star) | doc 13 | README "Metrics", doc 00, deck |
| Demo-app domain and backlog A0–A10 | doc 08 | doc 18 |
| Templates list | `templates/` folder | doc 06, README template list |
| Design system versions (`DESIGN.md`, `demo-app/DESIGN.md`, brand overlays) | doc 06 §4.1 | doc 05 (profile `templates.design`), doc 08 §1.1, doc 12 §9, `profiles/*.json` |
| Org chart, gate owners, twin consent | `company-os/org/people.json` | `company-os/org/ORG.md`, doc 10 §2.2, GLOSSARY |
| Job maps and desired outcomes | doc 10 §2.1 | `company-os/customers/jobs/`, GLOSSARY, doc 11 §3.1 |
| Deferred items | `docs/DEFERRED.md` | the owning doc of each item, OPEN-QUESTIONS (`deferred` rows) |
| Doc count and doc map | `docs/` folder | README doc map, doc 00 §doc list, IMPLEMENTATION-STATUS §1 |

After an edit, grep for the old value (for example `grep -rn 'P1–P1[78]' .`) to find stale copies.

## ID namespaces

The IDs below are in use. Don't invent new prefixes that overlap them.

| Prefix | Meaning | Defined in |
|---|---|---|
| `P1`… | Policy rules | doc 04 §4 |
| `F1`… | Factory backlog items | doc 18 §4 |
| `A1`… | Demo-app backlog items | doc 08 §3 |
| `K0.n` | Kernel components | doc 18 §1 |
| `M1`… | Metrics | doc 13 |
| `G1`–`G5` | Human gates | doc 04 |
| `FR-n` | Functional requirements | doc 02 |
| `TH-x` | Themes | doc 20 |
| `O1`–`O5` | Production metrics (Tier B) | doc 13 |
| `DiagMtrc1`… | Diagnostic metrics | doc 13, 17, 18, 19, 22 |
| `DesDcsn1`–`DesDcsn8` | Design decisions | doc 03 |
| `I1`–`I8` | Incident metrics | doc 21 |
| `L0`–`L3` | Autonomy levels | doc 14 |
| `Q-A1`, `Q-B1`… | Open questions, by section letter | OPEN-QUESTIONS |
| `job.<persona>.<job>`, `job.<persona>.<job>.oN` | Job maps and their desired outcomes (lower case, dotted, like semantic `m.` IDs) | doc 10 §2.1 |

`P` means policy rules only. Production metrics are `O1–O5` (doc 13), and implementation phases are written out as "Phase 0" to "Phase 6", never `P0`. Diagnostic metrics are `DiagMtrc1`–`DiagMtrc27`, and design decisions are `DesDcsn1`–`DesDcsn8` (doc 03). Plain `D` plus a number is no longer used.

## Writing style

- Plain, direct English. Short sentences. Lead with the point.
- Use tables for anything with more than two parallel items. Bold a lead-in phrase in a bullet list.
- Cross-reference as `doc NN §N`, and link the file the first time it appears in a doc.
- Use Mermaid for diagrams. They have to render on GitHub.
- Keep the `proposal` framing. Don't use ServiceMinder logos, and don't imply that the company endorses this or that we speak for it. Cite public sources only (doc 01 §2).
- Don't fabricate evidence. Synthetic personas and data are labelled as hypotheses and never counted as evidence. Costs are either `forecast` or taken from a real ledger.
- Use they/them for people unless their pronouns are stated.

## Editing rules

- **Scope discipline.** The design is already larger than the must-ship scope (doc 09). Don't add a new numbered doc or a new stage, seat, or policy rule unless the user asks for it. Prefer tightening existing docs.
- **Status honesty.** Never mark anything `built` in IMPLEMENTATION-STATUS without gate evidence (a gate run ID and a G4 decision). The one exception is K0, which is hand-built by design (doc 18 §1): its rows may say `built` on test evidence only, and must say they are not gate-evidenced. Update the hand-maintained counts and the `_Last updated_` date when you add or remove files.
- **Deferred items.** Anything you defer, stub, or mark stretch or "later" goes in [docs/DEFERRED.md](docs/DEFERRED.md), with why, the trigger to revisit, the owner doc, and the backlog ID if any. Remove a row only when the item is built or dropped, and say which.
- **Open questions.** To answer one, set its status to `answered` and record the answer, the source, and the date. Don't delete rows.
- **Templates.** Bump `version` when you change `fields` or `requiredSections`, and keep the old shape documented in doc 06. A running change pins `id@version`.
- **Numbering.** Don't renumber existing docs, rules, or backlog items, because other files cite them. Append new ones.

## Working with the code (K0)

Doc 18 §1 and doc 09 define K0. Q-B1, Q-B2, Q-C1, and Q-D1 are answered (OPEN-QUESTIONS). Node 23.6 or later runs the TypeScript directly, with no build step.

| Task | Command |
|---|---|
| Factory tests (engine, seats, benchmark 5/5, negative controls) | `npm run check:factory` |
| Engine and seat tests only | `npm run test:engine`, or `node --test 'seats/**/*.test.ts'` after editing seats |
| The CLI | `npm run factory -- new\|submit\|run\|gate\|status\|resume\|budget\|note\|verify-audit` (`run <id> --dry-run` uses canned $0 seat outputs in a temp copy) |
| The demo-app gate | `cd demo-app && npm run check` |

Rules:
- **Never make real `claude` calls in tests.** Tests inject a fake executor or use `--dry-run`. A real call spends money and is recorded in a change's ledger.
- **All profiles are Opus-only.** Every tier in `profiles/*.json` maps to `opus` and the allowlist is `[opus]`. Don't add another model without the user's say-so.
- Only the engine changes state (P1). Agents write artifacts and never edit `state.json` or `audit.jsonl` directly. Don't hand-edit anything under `work/`.
- The demo-app gate is `npm run check`. Protected paths (validation contracts, `legacy/` parity fixtures, `bench/`) are never edited by the builder.
- UI work uses the pinned design system: `DESIGN.md` for the control plane, `demo-app/DESIGN.md` plus brand overlays for the demo app. Editing a design system is its own `ui` change (doc 06 §4.1).
- IMPLEMENTATION-STATUS is hand-maintained until `npm run status` exists ([DEFERRED](docs/DEFERRED.md)). After that, don't hand-edit it.
