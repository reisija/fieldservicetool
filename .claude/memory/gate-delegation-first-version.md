---
name: gate-delegation-first-version
description: "On 2026-12-07 the PM delegated factory gate approve/reject decisions to Claude until the first version (A10, A2, A3) is built, to avoid delays"
metadata:
  node_type: memory
  type: project
  originSessionId: 7c7aa262-8cc4-4be2-b20d-4742104f3833
  modified: 2026-12-07T07:16:33.602Z
---

On 2026-12-07 the user (PM "Alex ze PM") said: "i need to build first version asap, so till then, approve/reject whatever helps get there wo delays/faster".

**Why:** speed. Earlier they had pre-approved gates up to A0, and they kept answering "approve" or "agree" to Claude's recommendations.

**How to apply:**
- Until the first version is built (interpreted as A10 Locations page, A2 jobs and invoices, A3 royalty parity), Claude decides G1–G4 by following its stated recommendation.
- Every decision is recorded with `--by "Alex ze PM"` and a note that starts "[Delegated by the PM on 2026-12-07 until first version; decided by Claude]", so the audit log stays honest.
- Before accepting at G4, Claude still produces local evidence (gate check on the merged code, a browser check for UI).
- Claude reports each decision to the user.
- Budget raises still need explicit user say-so: the permission classifier blocked an implied one. Ask the user to raise when needed.
- Related: [[frontier-credit-budget]], [[use-opus-for-subagents]].
