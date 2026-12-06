# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor, and others) working in this repo. Humans should start with [README.md](README.md).

## What this repo is

**Intent-to-Ship**: a local proof of concept of an AI-native PM workflow, written as a proposal for ServiceMinder. A deterministic engine moves a change from intent to shipped code through agent stages and human gates (G1–G5).

**Current state: design documents only.** No code, no `package.json`, no git history. Don't claim that anything runs, and don't run `npm` scripts. The README's run commands are planned, not built yet. [IMPLEMENTATION-STATUS](docs/IMPLEMENTATION-STATUS.md) is the source of truth for what exists.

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
| `DESIGN.md` | Visual design system for the control plane UI ([designmd.ai](https://designmd.ai/) format). Read it before writing any HTML or CSS. |

Planned code layout (doc 09 Phase 0, doc 18 §1): `factory/`, `demo-app/`, `company-os/`, `openspec/`, `profiles/`, `backlog/`.

## Sources of truth

Several facts are repeated across docs. Edit the owning doc first, then update every copy in the same change.

| Fact | Owner | Copies to keep in sync |
|---|---|---|
| States, transitions, policy rules P1–P22 | doc 04 | README, doc 00, GLOSSARY, doc 09 |
| Backlog order (K0, F1–F12, A1–A7) | doc 18 §4 | doc 09, IMPLEMENTATION-STATUS |
| Profiles and presets | doc 05 | README "Configurable per intent", doc 00 |
| Metrics (M1–M12, north star) | doc 13 | README "Metrics", doc 00, deck |
| Demo-app domain and backlog A1–A7 | doc 08 | doc 18 |
| Templates list | `templates/` folder | doc 06, README template list |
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

`P` means policy rules only. Production metrics are `O1–O5` (doc 13), and implementation phases are written out as "Phase 0" to "Phase 6", never `P0`. Diagnostic metrics are `DiagMtrc1`–`DiagMtrc21`, and design decisions are `DesDcsn1`–`DesDcsn8` (doc 03). Plain `D` plus a number is no longer used.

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
- **Status honesty.** Never mark anything `built` in IMPLEMENTATION-STATUS without gate evidence (a gate run ID and a G4 decision). Update the hand-maintained counts and the `_Last updated_` date when you add or remove files.
- **Open questions.** To answer one, set its status to `answered` and record the answer, the source, and the date. Don't delete rows.
- **Templates.** Bump `version` when you change `fields` or `requiredSections`, and keep the old shape documented in doc 06. A running change pins `id@version`.
- **Numbering.** Don't renumber existing docs, rules, or backlog items, because other files cite them. Append new ones.

## When code starts (K0 onward)

Doc 18 §1 and doc 09 define what K0 is. Until K0 exists, check these open questions before you write code: Q-B1 (`claude -p` or the Agent SDK), Q-B2 (billing), Q-C1 (OpenSpec non-interactive), and Q-D1 (PGlite RLS). The planned conventions are:

- Node and TypeScript. The control plane is plain HTML with no build step, styled from the tokens in [DESIGN.md](DESIGN.md).
- Only the engine changes state (P1). Agents write artifacts and never edit `state.json` or `audit.jsonl` directly.
- The gate is `npm run check`. Protected paths (validation contracts, `legacy/` parity fixtures) are never edited by the builder.
- After K0, IMPLEMENTATION-STATUS is generated by `npm run status`. Don't hand-edit it after that point.
