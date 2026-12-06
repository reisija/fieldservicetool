---
name: use-opus-for-subagents
description: "In the Intent-to-Ship build, run subagents on Opus, not Sonnet, to save cost"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 7c7aa262-8cc4-4be2-b20d-4742104f3833
  modified: 2026-12-06T10:33:04.784Z
---

Use Opus (inherit the parent model) for subagents during the Intent-to-Ship K0 build. Don't downshift to Sonnet to save budget.

**Why:** On 2026-12-06 the user said "you should use mostly opus for this build", after I had started three of five build agents on Sonnet.

The user then said "opus only, ok?", so there are no exceptions.

**How to apply:** Omit the `model` override for every agent, so it inherits Opus. Never pass sonnet or haiku. Budget for the build is about $100, priced at Opus rates.
