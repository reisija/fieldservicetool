# 12. Governance, work orders, and traceability

This doc adapts the Opsera "software factory model": a governed engineering workflow instead of a collection of separate coding sessions, built to stop **architecture drift**, the gap between designed intent and shipped code.

## 1. Five stages mapped onto our workflow

| Opsera stage | Our states | Artifact handed forward |
|---|---|---|
| **Define** | draft → intake → G1 → planning | Intent, triage, plan |
| **Design** | council → G2 → spec → G3 | OpenSpec change (proposal, design, delta specs) = **living specification** |
| **Build** | build → verify → review | Work orders executed in a worktree |
| **Govern** | runs *during* every stage, not after | Policy check results per stage |
| **Deliver** | G4 → retro → released → learn → G5 | Merge, archived spec, decision record, outcome |

## 2. Living specifications
- OpenSpec `specs/` is the current truth, and `changes/` holds the proposed deltas. On archive, deltas merge into the current specs, so the spec stays in step with the code.
- Every artifact carries stable IDs: intent `I-12`, requirement `R-12.3`, scenario `S-12.3.1`, decision `D-0007`, work order `WO-12-04`.
- Specs, work orders, and decisions link to each other by ID, which makes a linked graph that Obsidian can show (doc 10).

## 3. Work orders (replacing free-form `tasks.md` items)

Each task in `tasks.md` gets a machine-readable work order in `openspec/changes/<id>/work-orders/WO-*.yaml` (see the `work-order` template). This gives the builder "a contract instead of a vague ticket."

```yaml
id: WO-3-02
title: Compute royalty lines per period
traces_to: [R-3.1, R-3.2, D-0004]
acceptance_criteria: [S-3.1.1, S-3.1.2, S-3.2.1]
dependencies: [WO-3-01]
out_of_scope: [ACH collection, tax on royalties]
owner: builder@opus            # agent seat + model; human owner = PM of the change
allowed_paths: [demo-app/src/royalty/**, demo-app/test/royalty/**]
protected_paths: [demo-app/legacy/**]
policies: [money, tenancy, owasp-api]
evidence: [test, parity]
```

- The builder runs **one work order at a time**, in dependency order. This keeps each context small, following the BMAD lesson.
- Edits outside `allowed_paths` fail the gate (`scope-violation`).
- The gate checks each work order's acceptance criteria separately, so retries rework only the failed work orders. This is the "targeted revisit" from the NTT article.

## 4. Policy packs: governance during generation

Policies are versioned files in `company-os/policies/<pack>.md` (rules) together with `<pack>.checks.json` (machine checks). Each rule declares the stages where it applies:

| Pack | Example rules | Applied at |
|---|---|---|
| `tenancy` | Every new table has RLS enabled and a policy. Every endpoint has a leak test. | spec (design section present), work order (paths and tests), verify (leak suite) |
| `money` | Integer cents. A single rounding point per period. Idempotent writes. Parity fixtures cover the change. | spec, verify (parity), review (money reviewer) |
| `owasp-api` | Authorization on every route, input validation, no mass assignment | design, review (security) |
| `observability` | Trace span per endpoint, structured logs, an alert for new failure modes | design, verify (lint rule) |
| `analytics` | Events follow the taxonomy, and the success metric is defined | spec (readiness), verify (event-emission test) |
| `coding-standards` | Lint, file size limits, no skipped tests | verify |
| `privacy` | Data inventory, purpose and lawful basis, retention, deletion and export (DSAR), consent, residency. Every new column carries a data-classification tag. | spec (Data inventory), verify (tag check), review (privacy) |
| `security` (extends `owasp-api`) | STRIDE-lite threat model, no high or critical dependency advisories, no secrets | spec (Threat model), verify (`npm audit`, secret scan), review (security) |
| `accessibility` | WCAG 2.2 AA, colors only from the pinned design system's tokens, brand overlays limited to color and typography with AA contrast, empty, error, and loading states | spec (UX states), verify (token lint, overlay check), review (ux) |
| `performance` | p95 per touched endpoint within the `nfr-baseline.md` budget and no more than 10% worse than base | spec (NFR targets), verify (load smoke), review (performance) |
| `resilience` | Reversible migrations, rollback plan, RPO and RTO impact stated | spec (Rollback plan), verify (up → down → up), review (architecture), R1 (ops readiness) |

- Labels and profiles select packs. Policy P2 forces `money` and `tenancy` on, and P23 forces the non-functional packs on for their labels (§9).
- **A violation blocks the stage** (`policy.violation` event). It does not just warn.
- A **policy coverage view** in the control plane shows, for each change, which packs apply, which rules were checked at which stage, and the result. This is our version of Opsera's "Policy Coverage by Framework."

## 5. Architecture approval before implementation
Opsera's point is that rejecting a design early is cheap compared with rewriting days of work. In our flow, G3 approves `design.md` (data model, API, NFRs, tenancy, money) **together with** the work-order plan before any build call runs. A design change after G3 requires going back to `spec` through G4 reject-to-spec.

## 6. Legacy intent recovery (a direct fit for ServiceMinder's rewrite)
ServiceMinder's hardest problem is behavior parity with a system thousands of locations depend on. An optional **recover** stage can run before `council` when the intent has the label `data-migration` or `legacy`:
- A recovery seat reads `company-os/domain/legacy/*` and any legacy code or fixtures, and writes **recovered intent**: the business rules the old system actually implements, including quirks customers rely on.
- The output is reviewed at G1-recover, a variant of G1, before it becomes input to the council.
- This keeps undocumented behavior from being silently dropped *or* silently copied.

## 7. Traceability matrix

Generated by the engine for each change, and across all changes (`/api/traceability`):

| Intent | Requirement | Scenario | Work order | Commit / files | Test / evidence | Gate run | Review | Decision |
|---|---|---|---|---|---|---|---|---|

Gaps are flagged:
- a requirement without a scenario
- a scenario without evidence
- a commit without a work order
- a work order without a requirement

At G4, any gap is a blocking item.

## 8. Metrics (canonical definitions: doc 13. Traceability coverage = M10, rework rate = M9, policy coverage = DiagMtrc9.)

| Metric | Definition |
|---|---|
| **Traceability coverage** | % of merged commits that trace to an approved work order and, through it, to a requirement and an intent. Target 100% for factory-built code. |
| **Rework rate (30-day)** | Share of merged lines reverted, substantially rewritten, or hotfixed within 30 days of `released` |
| **Policy coverage** | % of applicable rules checked, per change and per pack |
| **Architecture drift** | Count of design.md decisions contradicted by later code, found by the periodic contradiction check (doc 10 §3) |

Lines of code per week is deliberately **not** tracked.

## 9. Non-functional review

Privacy, security, accessibility, performance, and resilience reuse the money and tenancy pattern: **label → council seat + mandatory reviewer + policy pack → deterministic check**. There are no new states or gates. Triage sets the label and G1 confirms it. Readiness checks the spec sections (P24) before G3, `verify` runs the pack checks, and reviewer findings reach G4. P23 (doc 04 §4) makes each row mandatory for its label, and no profile can relax it.

**K0 status.** The label → seat step is designed and deferred: P23 is not wired ([DEFERRED](DEFERRED.md) §1). In K0 a council seat runs when the profile's `council.seats` lists it, and an intent can add one through `overrides`, as A9 did with `privacy` for its `pii` label. The table below is the design target.

| Label (set at triage, confirmed at G1) | Seat (council) | Mandatory reviewer | Policy pack | Deterministic checks (verify) | Spec must contain |
|---|---|---|---|---|---|
| `pii`: the change stores or processes personal data | privacy (new seat, opus) | privacy | `privacy` (GDPR, PIPEDA, CCPA/CPRA, Quebec Law 25, all hypotheses until legal confirms, Q-I1): data inventory, purpose and lawful basis, retention, deletion and export (DSAR), consent, residency | Each new column carries a data-classification comment (`-- class: pii\|sensitive\|internal\|public`). An untagged column fails. | A **Data inventory** section in design.md |
| `security`: auth, payments, integrations, new endpoints, file handling | security (new seat, opus) | security | `security`, which extends `owasp-api` | `npm audit --omit=dev --audit-level=high` against the public registry, plus the existing secret scan (P6) | A short **Threat model** (STRIDE-lite) section |
| `ui`: user-facing UI changes, and any edit to a design system or brand overlay | UX (existing) | ux (files `accessibility` findings) | `accessibility` (WCAG 2.2 AA) | (1) Token conformance against the **pinned** design system: no hard-coded colors outside `DESIGN.md` tokens (control plane) or `demo-app/DESIGN.md` tokens (demo app). (2) `accessibility.overlay`: every brand overlay in `company-os/brands/` overrides only color and typography tokens, and every resulting text pair meets AA contrast in both themes (doc 08 §1.1). An axe check is deferred until a headless browser exists (Q-I4). | UX states: empty, error, loading |
| `perf`, or automatically when routes are touched | performance/NFR (existing; now also in `standard`) | performance | `performance` | A local load smoke test (a Node script with no dependencies) measures p95 per touched endpoint against the budget in `company-os/nfr-baseline.md` **and** against base. The ratchet allows no more than 10% worse. | **NFR targets** as testable scenarios |
| `data-migration`, or any schema change | architect | architecture | `resilience` | Reversible migrations: each migration ships a down file or a tested restore. Verify applies up → down → up on a scratch database. | **Rollback plan**, with RPO and RTO impact |

- **Automatic labels.** The engine adds `perf` when a work order's `allowed_paths` include route files, `data-migration` when they include migrations, and `ui` when they include `DESIGN.md`, `demo-app/DESIGN.md`, or `company-os/brands/**`, so these labels can't be missed at triage.
- **Design system edits.** Editing a design system is its own `ui` change, reviewed by the UX seat, and bumps its version. Running changes keep the version they pinned (doc 06 §4.1).
- **Budgets.** Latency, RPO, RTO, accessibility, and privacy baselines live in [`company-os/nfr-baseline.md`](../company-os/nfr-baseline.md). A spec may tighten a budget. Loosening one needs a G2 decision.
- **Pack files.** `company-os/policies/{privacy,security,accessibility,performance,resilience}.md` list each rule, the stage that checks it, and whether it is deterministic or reviewer-judged (§4).

### 9.1 Backup, business continuity, and disaster recovery

| Concern | Where | Rule |
|---|---|---|
| RPO and RTO targets | `company-os/nfr-baseline.md` (`#rpo-rto`, `#backup`) | Hypotheses until confirmed (Q-I2). A `data-migration` spec states its impact on them. |
| Backup and restore runbook | doc 15 §10, `company-os/runbooks/RB-db-backup-restore.md` | Tier B only. Tier A has no real backups. |
| Restore drill | doc 15 §10 | Monthly (doc 22 §2), run as a `fast` change with evidence |
| Ops readiness at R1 | doc 15 §10 | Runbook exists, alerts exist, rollback tested, and a restore drill passed within the last 30 days. Any gap blocks R1. |
| Factory state | `work/` and `factory/releases/` are in git | **Gap:** git is version history, not a backup. One laptop holds the only copy (Q-I3). |
| DR incident | doc 21 §11 | Data loss → restore from backup within RTO |

### 9.2 Compliance control map: evidence support, not certification

ISO 27001 and SOC 2 apply to an organization, not to a tool. The factory doesn't make anyone certified or compliant. It produces **per-change evidence** that an auditor could sample. This is a proposal, and the mapping is ours.

| Control | Topic | Factory evidence |
|---|---|---|
| SOC 2 CC8.1 | Change management | Gate records (`gates/G*.json`), the hash-chained audit trail (doc 14 §8), traceability matrix (§7), decision records |
| SOC 2 CC6.x | Logical access | Tenancy pack results, tenant-leak suite, RLS policies, tenancy reviewer findings, segregation of duties (P8) |
| SOC 2 CC7.x | Monitoring and incident response | Incident records, timelines, and postmortems (doc 21), alert checks in ops readiness |
| ISO 27001:2022 A.8.25 | Secure development life cycle | The workflow itself: gate records G1–G5, policy-pack results per stage |
| A.8.28 | Secure coding | `security` and `coding-standards` pack results, security reviewer findings, `npm audit` and secret-scan output |
| A.8.29 | Security testing in development and acceptance | Validation contract (doc 14 §1), verify results, QA validator evidence, security reviewer findings |
| A.8.32 | Change management | Gate records, audit chain, R1 decisions, canary analysis records (§10) |
| A.5.34 | Privacy and protection of PII | Data inventory sections, classification-tag check results, privacy reviewer findings |
| A.8.13 | Information backup | Restore drill records, backup runbook |
| A.5.29 / A.5.30 | Information security during disruption / ICT readiness for business continuity | Restore drill records against RPO and RTO, ops-readiness checklists at R1, DR incident records |

### 9.3 Digital twins of people: privacy review

A digital twin (doc 04 §3.1, doc 10 §2.2) models how one employee decides. That is **profiling** of an employee, so it gets its own review even though no product data is involved. The legal reading below is a hypothesis until legal confirms (Q-I1).

| Concern | Public source | Rule in the factory |
|---|---|---|
| Automated decisions with significant effect | [GDPR Art. 22](https://gdpr-info.eu/art-22-gdpr/), and profiling in [Art. 4(4)](https://gdpr-info.eu/art-4-gdpr/) | Twins are **advisory only** (P28). The engine refuses a decision whose approver is a twin or whose actor is not human. No decision about the person is ever made from their twin. |
| Employee data and monitoring | [GDPR Art. 88](https://gdpr-info.eu/art-88-gdpr/) (employment context). In Germany, technical systems that can monitor employee behaviour need works-council co-determination ([BetrVG §87(1) no. 6](https://www.gesetze-im-internet.de/betrvg/__87.html)). | A twin exists only with the person's **consent** (`twin.consent` in `company-os/org/people.json`). Consent is per person and can be withdrawn, which stops new suggestions. A deployment in a jurisdiction with works councils needs their agreement first. |
| Canadian private-sector employees | [PIPEDA fair information principles](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/) (consent, limiting use, openness, individual access) | The same consent rule. Purpose is limited to gate suggestions and the agreement metric. |
| Data minimisation | GDPR Art. 5(1)(c) | Inputs are only factory decision records: the person's gate decisions and PM notes. **No chat, email, or meeting ingestion** in K0 (deferred, [DEFERRED](DEFERRED.md) §6). |
| Transparency and access | GDPR Art. 13–15 | A person can see every suggestion their twin made (`work/*/twins/`) and its agreement rate. A view, correct, and delete UI is deferred until the control plane exists. |
| Impact assessment | [GDPR Art. 35](https://gdpr-info.eu/art-35-gdpr/) | A DPIA is expected before twins run on real employees beyond the POC. In the POC only Alex ze PM is real; the other 9 people are synthetic. |
| Retention | GDPR Art. 5(1)(e) | Open (Q-I6). Until it is answered, twin outputs live with the change in `work/<id>/twins/`. |

The rules are listed in `company-os/policies/privacy.md` under `privacy.twin.*`.

## 10. Release control: flags, canary, and experiments

The flow already ends in `released → learn → G5_outcome`. This section adds how a feature reaches users and how we judge it, with **no new states**. Rules P25–P27 (doc 04 §4). The post-release assessment that G5 reads is owned by doc 11 §3.

### 10.1 Feature flags (default for feature changes)

| Part | Design |
|---|---|
| Spec | design.md gets a **Rollout** section: flag key, owner, expiry date, and steps (internal or test tenant → named locations or a % of locations → all) |
| Runtime | Flags are data in the demo app: a `feature_flags` table with tenant targeting at portfolio, franchisor, and franchisee level, plus a percentage. Assignment is a deterministic hash of flag key and location ID. No vendor SDK. Local only. |
| Verify | New routes and UI sit behind a registered flag (lint). The flag registry entry has an owner and an expiry. |
| Prod steps | Each prod enablement step is a mutating prod action under P21, so it needs IC or PM approval |
| Flag debt guard | A flag at 100% for longer than `release.flagMaxAgeDays` (default 30), or past its expiry, auto-creates a `fast` cleanup change in `draft` (DiagMtrc22) |
| Mitigation | Turning the flag off is the first mitigation in doc 21 §5 |

### 10.2 Canary (default in both tiers)

**The canary covers the deploy. The flag covers the feature.** A Tier B rollout catches a bad build. A flag catches a bad feature, and it can be turned off without a redeploy.

| Tier | Canary | Analysis at each step |
|---|---|---|
| **B** | Argo Rollouts, 10% → 50% → 100% (doc 15 §4) | Error rate, p95 latency against the `nfr-baseline.md` budgets, and the change's guardrail metrics |
| **A** (no cluster) | Flag-based: the internal or test tenant, then a few named locations, then all, driven by the synthetic traffic generator (Q-D3) | The same checks, computed in code before each widening |

- **A failed step** rolls back automatically (a pre-approved `auto: true` runbook step under P21), opens an incident (doc 21), and records `defect.escaped` against the change.
- **Widening** a step in prod needs P21 approval. Only the automatic rollback is pre-approved.
- **Evidence.** Each release stores a **canary analysis record**: steps, metrics per step, thresholds, and the verdict. G5 and R1 show it.

### 10.3 A/B experiments (optional per intent)

| Part | Design |
|---|---|
| Intent | An optional `experiment` block: hypothesis, primary metric (a doc 17 semantic metric ID, required), guardrail metrics (doc 13 counter-metrics), randomization unit, MDE, alpha, power, and maximum duration |
| Unit | Default **location (franchisee)**, never the individual user. This avoids cross-tenant contamination and respects tenancy. Franchisor consent may be needed (Q-J2). With 55+ brands and 2,300+ locations (company-os/PRODUCT.md), power per brand can be low (Q-J3). |
| Pre-registration at G3 | The engine computes sample size and duration from the MDE and the baseline. The analytics seat checks that the events exist in `analytics/event-taxonomy.md`, and readiness fails otherwise. design.md gets an **Experiment** section. |
| Assignment | Through the flag system. Variants are flag values. |
| Readout | **Computed by code, not by an agent:** a two-proportion z-test or Welch's t-test, fixed horizon. No early stopping unless a sequential method is configured (Q-J1). |
| Decision | The learn seat explains the readout. G5 decides keep, iterate, or cancel. |
| Log | Every experiment gets an entry in `company-os/analytics/experiments.md` (`templates/experiment.md`): hypothesis, metric, result, decision |
| POC data | The synthetic traffic generator (Q-D3), labelled synthetic and never counted as evidence |
