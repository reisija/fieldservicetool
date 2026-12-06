# 21. Incident management

Incidents are part of the factory, not an afterthought. They close the loop from production back to product thinking:

**signal → incident → mitigation → bug/fix → postmortem → spec and factory tuning**

The same machinery covers **both targets**: the demo app (customer-facing) and the factory itself (a stuck pipeline, a bad factory release, runaway spend).

## 1. Principles
1. **Mitigate first, fix second.** Restore service (rollback, disable, freeze) before diagnosing. A fix goes through the normal factory flow, using the fast lane.
2. **Humans command, agents assist.** A human **incident commander (IC)** owns every incident. Agents investigate, draft, correlate, and propose. They never execute mutating production actions on their own, except pre-approved runbook automations (P21).
3. **Blameless and systemic.** Postmortems ask which gate, context, or spec let the incident through. The answers become changes to specs, policies, the benchmark, and the Company OS.
4. **Every incident is attributed or explicitly unattributed.** It is linked to the originating change(s) when known. That attribution feeds M7b, M6, and the autonomy ladder's demotion rule.

## 2. Incident lifecycle (separate state machine)

```mermaid
stateDiagram-v2
    [*] --> detected
    detected --> triaged
    detected --> dismissed: duplicate / false positive (reason)
    triaged --> mitigating
    mitigating --> mitigated
    mitigated --> resolved
    resolved --> postmortem
    resolved --> mitigating: reopen (regression within 72h)
    postmortem --> closed: PM1 approved + all actions filed
    dismissed --> [*]
    closed --> [*]
```

| State | Entry | Exit criteria | Who |
|---|---|---|---|
| `detected` | An alert, a failed post-merge check, a manual report, or a factory self-check (§3) | Acknowledged by the IC | engine pages the IC (control plane, or Slack once the adapter exists) |
| `triaged` | IC acknowledged | Severity set, affected area and tenants identified, IC assigned | IC + investigator seat |
| `mitigating` | Mitigation chosen | Impact stopped: SLO back in budget, or the feature disabled | IC approves the action. A runbook executes it. |
| `mitigated` | Impact stopped | Root cause hypothesis is confirmed **and** a fix change exists or no fix is needed | IC |
| `resolved` | Fix released, or no fix needed | Monitored for 24h (configurable) with no recurrence | engine |
| `postmortem` | Resolved | Postmortem reviewed at gate **PM1**, and **all action items filed as changes** | IC + PM |
| `closed` | PM1 approved | n/a | n/a |

### 2.1 Incident types

Every incident record has a type (`templates/incident.md`, field `incidentType`). The type picks the default runbook and the postmortem focus. Severity is set separately.

| Type | Target | Typical signal | Default first mitigation | Demo scenario (§11) |
|---|---|---|---|---|
| `performance` | demo-app | p95 SLO burn, slow rollup | Roll back (Argo) or disable the flag | Seeded slow rollup |
| `money-correctness` | demo-app | Parity break on `main`, wrong royalty totals | Revert, freeze the area | Parity break on `main` |
| `tenant-leak` | demo-app | Tenant-leak test fails on `main`, manual report | Disable the endpoint, freeze the area | n/a |
| `outage` | demo-app | Health check down, error-rate alert | Roll back | n/a |
| `data-loss` | demo-app | Dropped table, deleted volume, failed restore drill | Lock writes, restore from backup within RTO (`RB-db-backup-restore`), measure loss against RPO | Data loss in prod (DR) |
| `canary-failure` | demo-app | A canary step fails analysis (doc 12 §10.2) | Automatic rollback or flag off | Canary failure |
| `factory-release` | factory | Benchmark regression after activation | `factory rollback` to the previous release | Bad factory release |
| `factory-self-check` | factory | Stuck change, runaway spend, broken audit hash chain (§3) | Pause the affected change or pipeline | n/a |
| `other` | either | Anything else. The postmortem proposes a new type if it recurs. | IC decides | n/a |

### Severity (configurable, `incidents/severity.md`)

| Sev | Definition (demo app) | Definition (factory) | Response |
|---|---|---|---|
| **SEV1** | Money is wrong or a tenant leak is possible, or prod is down | The factory accepted or released something that violates a policy rule (e.g. a gate bypassed) | Immediate. Change freeze on the area. Postmortem mandatory. |
| **SEV2** | A major feature is broken for many locations, or an SLO burns fast | The pipeline is blocked for all changes, or a bad factory release | Freeze on the area. Postmortem mandatory. |
| **SEV3** | Degraded or partial impact, with a workaround | One change is stuck, or a non-critical seat is failing | Postmortem optional (light) |
| **SEV4** | Cosmetic or low impact | Cosmetic | No postmortem. A bug is filed. |

The `money` or `tenancy` label raises the severity to at least SEV2 and always requires a postmortem.

## 3. Detection sources

| Source | Tier | Example |
|---|---|---|
| Canary analysis failure (doc 12 §10.2) | A, B | A canary step breaches the error rate, the p95 budget, or a guardrail. Rollback is automatic, and the incident records `defect.escaped`. |
| Alertmanager webhook (SLO burn, error rate, latency) | B | The p95 rollup latency SLO is breached in prod (the doc 15 §7 seeded scenario) |
| Post-merge check on `main` (nightly, or after every merge) | A, B | Parity or a tenant-leak test fails on `main` after a merge, which means something escaped the gates |
| Synthetic probes (QA validator flows run on a schedule against staging or prod) | A, B | Save-reload persistence fails |
| Manual report (control plane "Report incident") | A, B | The PM notices wrong royalty totals |
| **Factory self-checks** | A, B | No state transition for more than 2 SLAs (stuck), spend rate above budget × 3 (runaway), a gate runner error rate spike, a benchmark regression after activation, a broken audit hash chain |
| Bug escalation | A, B | An S1/S2 bug with a `money` or `tenancy` label auto-opens an incident |

Dedup: alerts with the same fingerprint (area + signal) within 30 minutes join the open incident.

## 4. Roles and seats

| Role | Actor | Does |
|---|---|---|
| **Incident commander** | Human (the PM in the POC) | Owns decisions: severity, mitigation, comms, resolution |
| **Investigator** | Agent seat (opus, **read-only tools**) | Correlates the incident with recent deploys and changes through the context graph lineage (doc 17), reads traces, logs, and metrics, and proposes ranked root-cause **hypotheses with evidence**. It may abstain (P11). |
| **Scribe** | Engine (code) | Builds the timeline automatically from audit, telemetry, alerts, deploys, and IC actions. No LLM is needed for facts. |
| **Comms drafter** | Agent seat (sonnet) | Drafts status updates per audience (internal, affected franchisees), using the affected-tenant list from the semantic layer. The IC approves every send. |
| **Fixer** | The normal factory (bug → fast-lane change) | Implements the fix with a repro test that fails first (doc 20 §3) |
| **Postmortem drafter** | Agent seat (opus, ≠ investigator model, P8) | Drafts the postmortem from the timeline and hypotheses. The IC and PM edit and approve it. |

## 5. Mitigation and runbooks
- Runbooks live in `company-os/runbooks/*.md` (`templates/runbook.md`). Each step is either **manual** or **automatable**, where an automatable step is a command from an allowlist plus its expected outcome.
- Standard mitigations:

| Mitigation | Target | Mechanism |
|---|---|---|
| **Turn the flag off (first choice)** | demo-app | Every feature change ships behind a registered flag (P25, doc 12 §10.1), so turning it off stops the feature without a redeploy |
| Roll back the app release | demo-app | Argo CD or Argo Rollouts rollback (Tier B), or `git revert` + redeploy (Tier A) |
| Restore from backup | demo-app | `RB-db-backup-restore` (doc 15 §10.2), within the RTO in `company-os/nfr-baseline.md` |
| Lock money writes | demo-app | A per-tenant read-only mode for invoice and royalty writes (a runbook step) |
| Roll back the factory release | factory | `factory rollback vN` (doc 18 §2). In-flight changes stay pinned. |
| Pause the factory | factory | Stop dispatching agent calls. Gates and the UI stay up. |
| Kill a runaway change | factory | Mark the change `blocked(incident)` and cancel its in-flight calls |

**P21 (human-approved mitigation):** any mutating action on staging or prod, or on the active factory release, requires IC approval, recorded in the audit trail. The only exceptions are runbook steps marked `auto: true` **and** pre-approved through a change of their own (for example, Argo Rollouts auto-abort on canary failure, or pausing the factory on a broken audit hash chain).

## 6. Freeze and error-budget policy
**P22 (freeze):**
- While a SEV1/SEV2 incident is open in an area (feature, epic, or theme, doc 20), releases to that area are frozen except for changes linked to the incident (`linkType: fixes`).
- When an SLO's error budget for an area is exhausted over the trailing 28 days, feature releases in that area are frozen until the budget recovers. Fixes and reliability enablers are exempt.
- The freeze shows as a banner on the board and as a release-gate (R1) block. The ranking policy (doc 19) boosts reliability work in frozen areas.

## 7. From incident to learning
1. **Attribution**: the investigator proposes the originating change(s), and the IC confirms. This writes a `defect.escaped` event with `found_in: incident` against those changes, which updates M7b, M6, M9, and the autonomy demotion rule (doc 14 §7).
2. **Fix**: a bug (doc 20) is created with `parent` set to the affected feature and `originChange` set. It runs the fast lane under P22 freeze exemption.
3. **Postmortem** (`templates/postmortem.md`): summary, impact (tenants, money, duration), a timeline (from the scribe), root cause, and **which gate should have caught it and why it didn't**. Then what went well, and action items.
4. **Action items are changes**, not notes. Typical ones:
   - A spec delta that adds the missing scenario.
   - A policy-pack rule.
   - A new **benchmark fixture** that reproduces the escape (doc 14 §9). This is mandatory for every SEV1/SEV2.
   - A Company OS rule or runbook update.
   - A seat or prompt tuning change.
   - An SLO or alert change.
5. **PM1 gate**: the PM and IC approve the postmortem. The incident closes only when every action item exists as a change with a parent.

## 8. Metrics (added to doc 13)

| ID | Metric | Formula |
|---|---|---|
| I1 | **MTTA** (time to acknowledge) | `triaged.ts − detected.ts`, p50/p90 |
| I2 | **MTTM** (time to mitigate) | `mitigated.ts − detected.ts`, p50/p90. This is the one to optimize first. |
| I3 | **MTTR** (time to restore, = O3) | `resolved.ts − detected.ts`. In Tier B, measured as alert fired → alert resolved. |
| I4 | **Incidents by severity and target** | count per week. Report the factory and demo app separately. |
| I5 | **Attribution rate** | incidents with a confirmed originating change ÷ incidents (target ≥ 80%) |
| I6 | **Repeat incident rate** | incidents whose root cause matches a closed postmortem ÷ incidents |
| I7 | **Postmortem action completion** | action-item changes accepted within 30 days ÷ action items filed |
| I8 | **Error budget burn** | SLO budget consumed per area per 28 days |

Counter-metrics: I2 MTTM is read together with I6 repeat rate, so fast mitigation can't hide unfixed root causes. I4 counts are read together with detection coverage (synthetic probe and SLO coverage per area), since fewer alerts can just mean less monitoring.

## 9. Control plane
- An **incident lane** pinned above the board, with severity color, IC, time open, the affected area, and an active freeze badge.
- **Incident detail**:
  - the timeline (scribe), the investigator's hypotheses with evidence and confidence, and the runbook with approve-step buttons (P21)
  - suspected changes, with links to their audit trails and gates
  - comms drafts awaiting approval, and the postmortem editor
- Adapters (later): PagerDuty or Opsgenie for paging, Slack for the incident channel and updates, and a status page. The local POC uses control-plane notifications.

## 10. Events (added to the doc 13 §4 contract)
`incident.detected`, `incident.triaged` (sev, area, ic), `incident.mitigation.proposed`, `incident.mitigation.approved`, `incident.mitigation.executed`, `incident.mitigated`, `incident.resolved`, `incident.reopened`, `incident.attributed` (change_ids), `freeze.started` / `freeze.ended` (area, reason), `postmortem.approved`, `postmortem.action.filed` (change_id). All of these go to the **audit** store as well as telemetry (doc 14 §8).

## 11. Demo scenarios
| Scenario | Target | Shows |
|---|---|---|
| **Seeded slow rollup in prod** (doc 15 §7) | demo-app, Tier B | Alert → incident → Argo rollback (MTTM) → bug with perf repro → fix → postmortem → benchmark fixture "prod-size seed data" |
| **Parity break on `main`** (seeded) | demo-app, Tier A | Post-merge check → SEV1 (money) → freeze E-2 → revert → postmortem. Which gate missed it? A missing fixture becomes a new fixture. |
| **Data loss in prod** (seeded: a dropped table or deleted volume) | demo-app, Tier B | Incident type `data-loss`, SEV1 if money data is affected, otherwise SEV2 → lock writes → restore from the latest backup with `RB-db-backup-restore` within RTO → measure lost data against RPO → postmortem |
| **Canary failure** (seeded) | demo-app, A or B | A canary step fails analysis → automatic rollback or flag off → SEV3 incident with `defect.escaped` → bug → postmortem (light) |
| **Bad factory release** (seeded) | factory | Benchmark regression after activation → SEV2 → `factory rollback v3` → postmortem → P18 tightened |

All seeded incidents are labelled `seeded` in the write-up.

## 12. Plan impact
- Factory backlog **F12, incident management** (theme TH-F, epic FE-4):
  - incident state machine and store, detection adapters (post-merge check and manual report first, Alertmanager with Tier B)
  - investigator, comms, and postmortem seats
  - runbooks with P21 approvals, freeze policy P22, PM1 gate, metrics I1–I8, and the incident lane
- **K0 minimum:** a manual `factory incident open|mitigate|resolve` CLI, post-merge check detection, `factory rollback`, and a postmortem template. That's enough for the Tier A parity-break scenario.
