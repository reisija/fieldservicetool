# 09. Implementation plan

The target is about 6–8 working days for the must-ship scope. Each phase ends with a demoable checkpoint.

> **Sequencing update (doc 18).** The factory is its own first target. Only **Phase 0 and a minimal Phase 1 (kernel K0)** are built by hand. Everything else in Phases 2–6 is delivered **through the factory** as changes F1–F9, interleaved with the demo-app changes A0–A10, in the order in doc 18 §4.
>
> The phase tables below still describe *what* gets built. Doc 18 §4 governs *when* and *how*.
>
> Items added by later docs are scheduled there too: clarify and the validation contract (F4), non-functional review (F17: labels, packs, perf smoke, migration reversibility), release control (F18: flags, canary, synthetic traffic, post-release assessment, experiments), the context broker and semantic layer (F5), the metrics dashboard and scorers (F6), Tier B (F8), and twin delegation and shadow scoring (F19, stretch). The constitution and benchmark seed are part of K0 and Phase 0. The org chart and twins in suggest mode (P28) are K0 scope (doc 18 §1).
>
> **Progress (2026-12-07):** A1, A8, A0, A9, A10 (appended) and A2 are done through K0; A3 is in progress. No F item has started, so the demo-app items ran ahead of F1–F4 on K0 v0.
>
> Status and actual cost are tracked in [IMPLEMENTATION-STATUS](IMPLEMENTATION-STATUS.md).

## Phase 0: Foundation (day 1)
| Task | Output | Done when |
|---|---|---|
| Repo init, `package.json`, `npm run` scripts | git repo | `npm install` works offline after the first run |
| `openspec init --tools claude` | `openspec/` | `openspec list` runs |
| Seed the Company OS vault (doc 10 §4) from public research | `company-os/` | Every file has an owner and a source |
| Default templates and profiles | `templates/`, `profiles/` | Frontmatter validates |
| Demo-app seed: server, PGlite, migration runner, `/health`, gate scripts, `legacy/` oracle fixtures | `demo-app/` | `npm run check` passes on an empty app |
| Backlog intents 1–7 | `backlog/*.md` | Each validates against `intent@1` |

## Phase 1: Workflow engine (days 2–3)
| Task | Done when |
|---|---|
| State machine and transition table (doc 04), with the K0 policy core: P1, P3–P6, P8 (doc 18 §1). P2, P7, and the rest arrive with later changes. | Unit tests cover every transition, and every guard refuses a forbidden move |
| File store: `state.json`, `events.jsonl`, `gates/` | Kill the process mid-stage, restart, and the change resumes |
| Profile resolver (preset + overrides + policy clamp) | Tests show the policy wins over the profile |
| Template renderer and required-section checker | A missing section fails the stage |
| Agent runner (`claude -p`, json output, schema, budget, tool allowlist) | One dry-run seat call records cost in the ledger |
| Budget ledger, forecast, degrade ladder | A simulated overspend triggers degrade, then blocked |
| Org chart, advisory gate owners, twin seat in suggest mode, P28 (doc 04 §3.1) | The gate brief lists owners and a twin suggestion with no-history fallbacks, a twin approver is refused, and a twin failure never blocks |

## Phase 2: Control plane UI (days 3–4)
| Task | Done when |
|---|---|
| REST and SSE server | The API in doc 07 §2 responds |
| Board, card, and change detail with timeline | The board updates live as the engine runs |
| Gate pages G1–G4 (G5 is a stretch goal) | Decisions are written to `gates/` and transition the change |
| New intent form rendered from template fields | A draft is created from the UI |
| Profiles and templates editors with versioning | An edit creates `@n+1`, and a running change keeps its pinned version |
| Integrations panel (stubs) | Shows local as active, and Jira, Linear, Slack, and GitHub as not connected |

## Phase 3: PM factory (days 4–5)
| Task | Done when |
|---|---|
| Seat prompts and schemas: triage, planner, the 7 council seats, spec writer, readiness verifier | Each returns valid JSON for backlog item 1 |
| Council protocol: fan-out, synthesis, moderated rounds, escalation to G2 | Item 1 produces a council log with at least one G2 card |
| OpenSpec change generation and readiness loop | `openspec validate` passes on the generated change |

## Phase 4: Build factory (days 5–6)
| Task | Done when |
|---|---|
| Worktree per change, builder seat | The builder implements item 1 in its worktree |
| Deterministic gate runner (`npm run check` in the worktree, diff scan) | A failing test loops back to the builder |
| Risk-routed reviewers | A `money` label invokes the money-correctness reviewer |
| G4 accept: merge, `openspec archive`, decision record, retro proposals | Item 1 reaches `done` with a full audit trail |

## Phase 5: Run the backlog and package (days 6–8)
| Task | Done when |
|---|---|
| Run items 1 → 0 → 2 → 3 end to end | All four are done, with no manual edits to the demo app. Item 3 passes the F17 checks. |
| Capture a "caught it" story: a gate that stopped plausible-but-wrong output | Written up with links to events and artifacts |
| Flag-based canary, learn, and G5 for item 3 on synthetic traffic (F18) | A canary analysis record and a post-release assessment exist, and G5 is decided on the board |
| Write-up and submission package (below) | Ready to send to the referrer |

## Phase 6 (stretch): Local delivery stack, Tier B (about 3–3.5 days)
Forgejo with an Actions runner, k3d, Argo CD, Postgres, Prometheus, and Alertmanager, plus the seeded-incident demo. See doc 15 §9 for the breakdown. It makes the DORA and MTTR metrics real.

## Cost estimate (must-ship scope)
| Item | Profile | Calls (approx.) | Estimated USD |
|---|---|---|---|
| 1 Tenancy | thorough | ~25 | 8–15 |
| 2 Jobs and invoices | standard | ~18 | 5–10 |
| 3 Royalty parity | thorough | ~25 | 8–15 |
| Development iterations on the engine | n/a | n/a | 5–10 |
| **Total** | | | **~25–50** |

These are rough estimates. They don't yet include F17 and F18 (forecast pending). The real numbers come from the ledger and will be reported.

## Risks
| Risk | Mitigation |
|---|---|
| Council output is verbose or generic | Strict JSON schemas, a word limit per field, and the skeptic seat graded on specific failure modes |
| Builder loops without converging | Loop caps go to `blocked`. Unknowns are resolved in the first tasks (BMAD lesson). |
| PGlite RLS limitations | Spike in Phase 0. Fall back to Docker Postgres if role switching doesn't work. |
| Token costs above budget | Profiles, degrade ladder, and hard ceilings. Start items under `standard`. |
| Scope creep in the control plane | No build step, plain HTML. G5 and the editors are stretch goals if time runs short. |
| Demo looks staged | Ship the raw event logs and artifacts, including the failures and loops |

## Submission package
1. **Link**: the repo (public, or a private repo shared with the referrer), with the README pointing to the walkthrough.
2. **Walkthrough**: one change (item 3, royalty parity) from intent to done. Screenshots or a 3-minute recording of the board, the G2 trade-off decision, the parity gate catching a rounding bug, G4 evidence, and the decision record.
3. **Two sentences on what it taught me**, drafted after the run so they reflect what actually happened. Example direction: *agents were fastest where the spec was exact and most dangerous where it was merely plausible, so the leverage moved to the gates and the domain rules, not the prompts.*
