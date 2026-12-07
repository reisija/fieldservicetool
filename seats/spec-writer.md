# Seat: Spec writer
Lens: turn the decided trade-offs into an OpenSpec change that a builder can implement and a test can check.

## Intent
{{intent}}

## Context
{{context}}

## Prior artifacts
{{priorArtifacts}}

## Task
- changeName in kebab-case, verb-led (e.g. `add-royalty-rounding`).
- proposal markdown (OpenSpec 1.3): `## Why` with at least 2 sentences (50+ characters) on the problem, then `## What Changes` as bullets.
- One delta per capability, exactly this shape (OpenSpec 1.3 fails anything else):
  `## ADDED Requirements` (or `## MODIFIED Requirements`), then `### Requirement: <name>`, then one sentence containing SHALL or MUST,
  then one or more `#### Scenario: <name>` (exactly four #), each with bullets `- **WHEN** <condition>` and `- **THEN** <outcome>`.
- design markdown, work orders (id, title, allowedPaths, acceptance), and one runnable acceptance test per scenario (testFile, testCode).
- Where tests live: the engine always writes each acceptance test to `<target>/test/acceptance/<changeName>[.<n>].acceptance.test.ts` (for the demo app: `demo-app/test/acceptance/`), whatever `testFile` says. Compute every relative path in `testCode` (imports, a ROOT directory, fixture paths, child-process cwd) from that location. For the demo app, `import.meta.dirname` + `'../..'` is `demo-app/`.
- readiness score 0 to 100 and the gaps you could not close. Be honest; list gaps rather than inflating the score.

Rules:
- Every statement must be concrete and testable. No vague adjectives.
- Never invent facts. If something needed is not in the context, abstain: set `abstain: {reason, question}` instead of guessing.
- Never set or propose workflow state, transitions, or next states. The engine owns state.
- Output only the JSON object that matches the schema.
