---
name: new-intent
description: Draft a new Intent-to-Ship intent from a one-line idea, validate it, and take it into the factory pipeline (new, submit, run), stopping at every human gate. Use when the user wants to start a new feature, change, or backlog item for the demo app or the factory.
---

# New intent → factory pipeline

You help the PM turn an idea into an intent file and run it through the K0 factory. Read `AGENTS.md` first. The PM decides every gate. Never record a gate decision, budget raise, or resume in their name without their explicit say-so in this conversation.

## 1. Draft the intent with the PM
- Ask only for what you can't infer: the problem (not the feature), who is affected, the evidence, what's out of scope, and the target (`demo-app` or `factory`).
- Pick the next free backlog ID (`ls backlog/ work/`; demo-app items are `A<n>`, factory items `F<n>`, per doc 18 §4). Don't renumber existing items.
- Write `backlog/<id>-<slug>.md` following `templates/intent.md` (copy the shape of `backlog/A0-app-shell.md`):
  - frontmatter: `template: intent@1`, `target`, `profile`, `labels: [...]` from the template's label options, optional `job` / `desiredOutcomes` only if a matching job map exists in `company-os/customers/jobs/`, and optional `overrides` as **inline JSON** (e.g. `overrides: {"budget": {"maxUsd": 10}}`). Multiline YAML maps are not parsed.
  - sections: Problem, Who is affected, Evidence, Out of scope (required), plus Success metric, Constraints.
- Evidence must be honest: no invented customer quotes or numbers. Say "no customer evidence" when there is none. Synthetic personas are hypotheses.
- Profile choice: `fast` for small low-risk UI or docs; `standard` by default; `thorough` for `money`, `tenancy`, `data-migration`, or `security` work. Profiles are Opus-only; don't add other models.
- Show the PM the draft and get an OK before creating the change.

## 2. Ingest
```bash
npm run factory -- new backlog/<file>.md --by "<PM name>"
npm run factory -- submit <id> --by "<PM name>"
npm run factory -- run <id> --dry-run      # optional, free (canned outputs)
npm run factory -- run <id>                # real model calls; costs money
```
Before the real run, tell the PM the profile budget (`profiles/<profile>.json` `budget.maxUsd`) and the triage forecast once it exists.

## 3. At each gate
`run` stops at a gate and prints its brief: what to look at, gate owners, and twin suggestions ("we think <name>'s twin would say…"). Twins only advise (P28).
- Summarise the brief for the PM in plain words, with your own recommendation, and wait.
- Record only what the PM decides: `npm run factory -- gate <id> <framing|trade-offs|spec-freeze|acceptance> <decision> --by "<PM name>" --notes "..."`. Trade-offs need `--choice <item>=<option>` for every open item.
- Then `run` again.

## 4. If blocked
`npm run factory -- status <id>` shows the reason. Ask the PM before any of these; each is an audited human decision with a written reason (doc 04 §2.1):
- **Budget pause:** `budget <id> --max <usd> --by "<PM name>" --reason "..."`.
- **Loop cap:** `loops <id> --kind spec|build|review --to <n> --by "<PM name>" --reason "..."`. Never above the P3 hard max (spec 4, build 5, review 3).
- **A frozen or protected test must change** (for example a route-coverage or nav test that a new feature legitimately extends): `amend <id> --path <test file> --by "<PM name>" --reason "..."`. Say exactly what may change in the reason.
- **Main moved on since the spec freeze:** `sync <id> --by "<PM name>"`. If there are conflicts, send the change back to build first, then `sync <id> --by "<PM name>" --keep-conflicts` so the builder resolves them, keeping both sides.
- **The frozen spec itself is wrong** (blocked from build, verify or review): `respec <id> --by "<PM name>" --reason "..."`. Build work is discarded and G3 must approve again.

After a budget or loop raise or an amendment, `resume <id> --by "<PM name>" --notes "..."`; after `respec`, just `run` again. Clarifications go in as PM notes (`note <id> ...`); later seats treat them as binding.

## 5. After acceptance
Accept merges into local main (no push). Run `npm run factory -- run <id>` once more to finish retro, then `verify-audit <id>`. Report the final cost from `status`, and update `docs/IMPLEMENTATION-STATUS.md` (status, gate run ID, cost) as AGENTS.md requires.
