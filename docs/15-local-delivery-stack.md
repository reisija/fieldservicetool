# 15. Local delivery stack: the full path, emulated on one machine

## 1. Goal
Close the loop that doc 13 marks as "not measured": **commit → PR → CI → staging → production → incident → recovery**. With this in place, DORA metrics (O1–O3) and escaped defects come from real events instead of definitions. Everything runs locally.

## 2. Two tiers (selected per run, in the profile `delivery.tier`)

| Tier | Release means | Needs | Use |
|---|---|---|---|
| **A, Lite** (default) | merge to `main` in the local git repo | Node only | Fast iteration on the PM and build factories |
| **B, Full path** | healthy rollout to the `prod` namespace | Docker (Colima), about 6–8 GB RAM | The submission demo, and real DORA and MTTR numbers |

NFR-1 ("no Docker") applies to Tier A only.

## 3. Components (Tier B)

| Concern | Choice | Why | Alternative |
|---|---|---|---|
| Git forge (GitHub stand-in) | **Forgejo** (or Gitea) in Docker | PRs, reviews, branch protection, webhooks, and **Actions-compatible CI**, so workflows port to GitHub almost unchanged | GitLab CE: much heavier |
| CI runner | **Forgejo Actions runner** (`act_runner`) | Runs `.forgejo/workflows/*.yml` in GitHub Actions syntax | `act` with no server: there are then no PRs or webhooks |
| Container registry | Forgejo's built-in package registry | One fewer component | `registry:2` |
| Kubernetes | **k3d** (k3s in Docker) | Starts in seconds and is light. The registry is easy to wire in. | kind; minikube (heavier) |
| Deploy / GitOps | **Argo CD** (CLI already installed) watching an `env/` repo | Gives real deploy, sync, health, and rollback events | Plain `kubectl apply` from CI (simpler, with fewer events) |
| Progressive delivery (**default**, P27) | Argo Rollouts canary, 10% → 50% → 100% with an AnalysisTemplate per step | Lets a canary catch a bad release automatically | None for feature changes. Tier A uses a flag-based canary (doc 12 §10.2). |
| Database | **Postgres** (in-cluster, one per namespace) | Prod parity for RLS. PGlite stays for tests and Tier A. | CloudNativePG operator |
| Observability | **OpenTelemetry Collector → Prometheus + Alertmanager**, Grafana optional | Health and error-rate SLOs produce alerts, and alerts produce incidents | Uptime-probe script only |
| Cloud services | **Not emulated by default** (see §6) | The demo app uses no cloud services | LocalStack (AWS), Azurite (Azure Storage) |

## 4. The emulated path

```
factory G4 accept
  → push branch to Forgejo, open PR (factory bot user), link change ID
  → CI: lint · tests · parity · tenancy · health ratchet · build image · push to registry
  → branch protection: CI green + required approval (PM, mirrors G4)
  → merge → CI bumps image tag in env/staging
  → Argo CD syncs staging → smoke + QA validator flows against staging URL
  → release gate R1 (new, human or auto per autonomy level; ops readiness, §10) → bump env/prod
  → Argo CD syncs prod as a canary 10% → 50% → 100%; analysis per step → healthy = RELEASED
       analysis fails → automatic rollback (auto: true, P21) → incident.opened → defect.escaped
  → Prometheus SLO alerts → Alertmanager webhook → engine:
       incident.opened → defect.escaped → hotfix intent (fast profile)
       rollback via Argo CD (one click or automatic on canary failure)
       health restored → incident.resolved
```

| New gate / state | Kind | Notes |
|---|---|---|
| `merged` → `staging` → `R1_release` → `released` | engine states fed by webhooks | They replace the single `released` state when tier = B |
| **R1 release gate** | gate | It may be automated at autonomy L2 and above, never for `money`, `tenancy` (P2), or the P23 labels. The ops-readiness checklist (§10) must pass either way. |

## 5. Metrics that become real (doc 13 production section)

| Metric | Event source |
|---|---|
| **O1 Deployment frequency** | Argo CD `sync succeeded` on `prod`, per week |
| **O2 Lead time for changes** | time from the first commit of the change to the first healthy prod sync containing that commit (p50/p90) |
| **M6 Change failure rate** | prod deploys followed by an incident, rollback, or hotfix within the window ÷ prod deploys |
| **O3 MTTR** | `incident.opened` (alert fired) → `incident.resolved` (alert resolved after rollback or fix), p50 |
| **O4 Customer-reported (escaped) defects** | incidents and post-release defects attributed to a change. This also feeds M7b. |
| M4 split | engine lead time (intent → G4) vs delivery lead time (G4 → prod). Shows whether the bottleneck is product thinking or the pipeline. |

New events, added to the doc 13 §4 contract: `pr.opened`, `ci.completed`, `pr.merged`, `deploy.synced` (env, image, healthy), `release.gate.decided`, `incident.opened`, `incident.resolved`, `rollback.executed`.

## 6. Cloud emulation: is LocalStack worth it?
- ServiceMinder runs on **Azure**, and LocalStack emulates **AWS**. Using it would show an AWS-shaped cloud for an Azure company.
- The demo app only needs Postgres and HTTP, and the cluster provides both. Emulating cloud services the app doesn't use adds setup with nothing to show for it.
- **Recommendation:** skip it by default. If a backlog item needs object storage (for example, invoice PDF export), add **Azurite**, Microsoft's own Azure Storage emulator. That matches their stack. LocalStack is for when the target cloud is AWS.

## 7. Demo scenario that exercises the whole path
1. Backlog item 3 (royalty parity) ships through Tier B.
2. A **seeded latent defect**, for example a slow rollup query under seeded production-size data, passes all pre-merge gates. That is realistic, since the test data is small.
3. In prod, the latency SLO alert fires. The engine opens an incident and records `defect.escaped` against the change. Argo CD rolls back, and MTTR is measured.
4. A hotfix intent is auto-created under the `fast` profile. The retro proposes adding a **performance check with production-size seed data** to the gate. That proposal must pass the factory benchmark (doc 14 §9) before it is adopted.
5. The dashboard shows the full loop with real DORA numbers. This is "what you did about a decision that went wrong," shown as a system.

The defect is seeded and labelled as seeded in the write-up, so the demo isn't presented as an organic failure.

## 8. Setup and operations
- `make stack-up`: Colima start → Forgejo + runner (docker compose) → k3d cluster with a registry → Argo CD + Prometheus/Alertmanager (Helm) → staging and prod namespaces with Postgres.
- `make stack-down` and `make stack-reset` give repeatable demos.
- Resources: Colima at 4 CPU and 8 GB is enough. This machine has 10 CPU and 32 GB.
- Secrets: local-only tokens, created by the setup script, stored in `.env.local` (git-ignored), and never placed in prompts (NFR-7).
- Adapter mapping: Forgejo is a stand-in for GitHub (doc 07 Integrations). The same adapter interface would target github.com later.

## 9. Plan impact (adds to doc 09)

| Phase | Tasks | Effort |
|---|---|---|
| **6a** Stack bring-up | compose for Forgejo and the runner, k3d plus registry, Argo CD apps for staging and prod, Postgres per namespace | ~1 day |
| **6b** Pipeline | CI workflow (reusing `npm run check`), image build, env bump, branch protection, factory bot user | ~0.5–1 day |
| **6c** Observability and incidents | OTel → Prometheus, SLO rules, Alertmanager webhook → engine incident handling, rollback action | ~1 day |
| **6d** Demo run | Seeded-defect scenario (§7), and DORA numbers on the dashboard | ~0.5 day |

Tier B is a **stretch goal after Phase 5**. The must-ship demo doesn't depend on it.

## 10. Canary, backup and restore, and ops readiness

### 10.1 Canary by default (P27)
- **Steps.** 10% → 50% → 100% of prod traffic. At each step an Argo Rollouts analysis checks the error rate, p95 latency against the `company-os/nfr-baseline.md` budgets, and the change's guardrail metrics.
- **Failure.** Automatic rollback (a pre-approved `auto: true` step under P21), an incident (doc 21 §3), and `defect.escaped` against the change.
- **Flags vs canary.** The canary covers the deploy (a bad build or config). The flag covers the feature (bad behavior for some tenants), and it can be turned off without a redeploy. A feature change uses both. Tier A has no cluster, so it uses only the flag-based canary (doc 12 §10.2).
- **Evidence.** The canary analysis record (steps, metrics per step, verdict) is stored with the release and shown at R1 and G5.

### 10.2 Backup and restore runbook
`company-os/runbooks/RB-db-backup-restore.md` (`templates/runbook.md`) covers Postgres in `staging` and `prod`:
- A scheduled `pg_dump` per namespace (a k8s CronJob) to a volume outside the cluster. WAL archiving for point-in-time recovery is a stretch.
- Restore into a scratch namespace, check, then swap. The prod restore is a mutating prod action, so it needs IC approval (P21).
- Targets: RPO and RTO from `company-os/nfr-baseline.md` (`#rpo-rto`, `#backup`). They are hypotheses (Q-I2).
- Tier A has no real backups. The PGlite data directory is copied per test run.

### 10.3 Restore drill
- **Cadence.** Monthly, in the doc 22 §2 monthly window. This is stricter than the quarterly test in `nfr-baseline.md#backup` because R1 needs a drill within 30 days.
- **Form.** A `fast` change with evidence: restore the latest backup into a scratch namespace, run the parity and tenant-leak suites and row counts, and record restore time against RTO and backup age against RPO.
- **Failure.** A failed drill opens a SEV3 incident and blocks R1 until a drill passes.

### 10.4 Ops readiness at R1

| Item | Passes when |
|---|---|
| Runbook | A runbook exists for the changed area, with a rollback step |
| Alerts | SLO alert rules exist for every touched endpoint |
| Rollback tested | The canary rollback or Argo rollback ran on staging, and migrations passed up → down → up in verify |
| Restore drill | A drill passed within the last 30 days |

Any unchecked item blocks R1, including an automated R1.

### 10.5 Factory state
`work/` and `factory/releases/` are in git. **Git is not a backup:** it is history on one laptop, so a lost disk or a corrupted `.git` loses everything. An off-machine copy (a bare mirror on another disk or remote) is an open question (Q-I3).
