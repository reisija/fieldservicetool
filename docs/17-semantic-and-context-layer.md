# 17. Semantic layer and context layer

Source: DataHub, "Context layer vs semantic layer." This is vendor content. We take the distinction, not the product.

> "A semantic layer is a business logic abstraction that provides consistent metric definitions across analytics tools." A context layer "extends semantic definitions with operational, temporal, and behavioral context."
> The semantic layer answers *"what is Q3 revenue in EMEA?"* It cannot answer *"why did it drop, and what should we do?"* That takes lineage, freshness, policies, and business rules.
> "Both consume context. Neither produces it." Start with the foundation.

## 1. Why this matters for ServiceMinder and for the factory
- ServiceMinder's own blog says "network-wide benchmarking only works when every location measures the same things the same way," and "AI is only as good as the data underneath it." That is a **semantic layer** problem: one definition of revenue, conversion, active location, and royalty base.
- The factory's agents fail mostly by **guessing domain rules**. That is a **context layer** problem: they need rules, ownership, freshness, provenance, and policy, delivered with each task.

## 2. Three layers in the POC

```mermaid
flowchart TB
    subgraph CONS["Consumers"]
        C1["council seats · spec writer · builder · validators · scorers · humans"]
        C2["demo-app rollups (backlog item 6) · factory dashboard (doc 13)"]
    end
    subgraph SEM["SEMANTIC LAYER"]
        S1["company-os/semantic/<br/>metrics.yaml · entities.yaml · dimensions.yaml<br/>one calculation per metric"]
    end
    subgraph CTX["CONTEXT LAYER (context broker, MCP)"]
        X1["context packs per seat+change<br/>rules · glossary · policies · lineage<br/>freshness · ownership · provenance<br/>workflow state · decisions · autonomy"]
    end
    subgraph FND["FOUNDATION (governed metadata, start here)"]
        F1["company-os vault (frontmatter: owner, review-by, source) · openspec specs<br/>work/#lt;id#gt; audit + telemetry + traces · git history · code index<br/>→ compiled into context/graph.json (nodes + typed edges)"]
    end
    SEM -- "how to calculate" --> CONS
    CTX -- "what applies here, is it current, who owns it, may I" --> CONS
    CTX --> SEM
    FND --> SEM
    FND --> CTX
```

## 3. Semantic layer: `company-os/semantic/`

There is one machine-readable definition per business metric and entity, in a dbt MetricFlow / Cube-style format kept as plain YAML.

```yaml
# metrics.yaml
- id: m.royalty_base
  label: Royalty base
  description: Gross invoiced revenue eligible for royalty, per franchisee per period
  entity: franchisee
  measure: sum(invoice.total_cents) - sum(refund.amount_cents)
  filters: [invoice.status in (issued, paid), invoice.period = royalty_period]
  grain: [franchisee, royalty_period]
  unit: cents
  rounding: none (round only at royalty line, see rules/royalty.md)
  owner: pm
  source: company-os/domain/rules/royalty.md
- id: m.lead_conversion
  label: Lead conversion rate
  measure: count(job where job.lead_id not null) / count(lead)
  grain: [franchisee, week]
  owner: pm
```

`entities.yaml` covers portfolio, franchisor, franchisee, territory, lead, job, invoice, payment, and royalty_period, with their keys, relationships, and tenancy scope. `dimensions.yaml` covers location, period, service category, and territory.

Rules:
- **S1:** a spec's success metric and every analytics event property that refers to a business quantity **must reference a semantic ID**. A new metric must be added to the semantic layer through a change. Readiness fails otherwise.
- **S2:** demo-app rollups (backlog #6) are **validated against `metrics.yaml`** by a gate check, so "revenue" means the same thing in the dashboard, the royalty calculation, and the analytics events.
- **S3 (dogfooding):** the factory's own metrics (doc 13) are also declared in `company-os/semantic/factory-metrics.yaml`, and the dashboard computes them from that file. One definition, one calculation.
- **S4:** an experiment's primary metric and guardrail metrics (doc 12 §10.3) and a post-release assessment's success metric (doc 11 §3.1) **must be semantic IDs**. Pre-registration at G3 fails otherwise.
- **S4 also covers job-map outcomes.** When an intent lists `desiredOutcomes[]` from a job map (doc 10 §2.1), each outcome with a semantic metric ID is measured through that ID in the post-release assessment at G5 (doc 11 §3.1). An outcome marked `metric: none yet` is reported as not measured. Turning it into a measured outcome means adding the metric through a change (S1).

## 4. Context layer: the context broker

This is a small local service (Node) exposed as an **MCP server**. Agents get it through `claude -p --mcp-config`, and the engine calls it directly. It replaces "dump files into the prompt" with **governed, scoped, fresh context**.

| Tool | Returns |
|---|---|
| `context_pack(seat, change_id)` | The minimal pack for this seat and stage: constitution, applicable rules and policies, glossary terms that appear in the intent, linked decisions, semantic definitions, prior artifacts. Each item comes with **provenance** (file@commit), **owner**, and **freshness**. |
| `lookup_term(term)` | The glossary definition, synonyms, and the semantic ID if one exists |
| `rules_for(area \| entity)` | Business rules and policy-pack rules that apply |
| `lineage(id)` | Upstream and downstream along traceability edges: intent → requirement → scenario → work order → file → test → deploy |
| `freshness(id)` | Last change, `review-by`, and whether linked code changed since the item was written (the stale flag, the Loom idea) |
| `may(seat, action, path)` | A policy decision (allowed paths, model allowlist, protected paths), shared with the engine |
| `workflow_state(change_id)` | Current state, open gates, autonomy level for the change's area |

Rules:
- **C1, scoped by seat:** each seat declares its context needs in `seats/<seat>.md`. The broker returns only those items, which keeps packs under the NFR-3 limit and enforces least privilege. For example, the builder never receives `legacy/` oracle values (P9).
- **C2, freshness is part of the answer:** items past `review-by`, or flagged stale by code changes, are returned with `stale: true`. If a seat depends on a stale **critical** item (a rule or policy), it must abstain (P11) rather than proceed.
- **C3, provenance on every item:** agents must cite the item IDs they relied on. The `domain-rules` scorer checks citations against outputs.
- **C4, the context layer doesn't produce context.** It only serves what the foundation holds. Gaps found by agents (a missing rule or an undefined term) become **retro proposals**, which are edits to the foundation through a change.

## 5. Foundation: the context graph
A build step (`npm run context:build`, run on every commit and at the start of every stage) compiles the foundation into `context/graph.json`:

| Node types | Edge types |
|---|---|
| term, rule, policy, metric, entity, decision, persona, insight, intent, requirement, scenario, work_order, file, test, deploy, incident | `defines`, `governs`, `measures`, `traces_to`, `implements`, `verifies`, `supersedes`, `owned_by`, `cites`, `deployed_as`, `caused` |

Sources:
- frontmatter and `[[wikilinks]]` in `company-os/`
- IDs in OpenSpec and work orders
- git history
- the code index (symbols to files)
- the telemetry and audit stores

The same graph powers the traceability matrix (doc 12 §7), the contradiction check (doc 10 §3), and Obsidian's graph view, since it uses the same links.

**Foundation health** is a diagnostic metric (DiagMtrc11):
- % of company-os items with an owner and an unexpired `review-by`
- % of glossary terms with a semantic ID where one applies
- % of scenarios with lineage to code and tests
- count of stale critical items

The DataHub advice to "start with the foundation" becomes a concrete number.

## 6. Plan impact
| Phase | Task |
|---|---|
| Phase 0 | Seed `company-os/semantic/` with 6–8 metrics and the 9 entities. Add frontmatter to every vault file. |
| Phase 1 | `context:build` graph compiler, and the context broker with `context_pack`, `lookup_term`, `rules_for`, `freshness`, `may`. `lineage` comes in Phase 4. |
| Phase 3 | Seats switch from file lists to `context_pack`. Enforce S1 in readiness. |
| Phase 4 | S2 gate check for rollups (when backlog #6 runs), and `lineage` for the traceability matrix |
| Later | Swap the file-based graph for Loom or DataHub if scale demands. The broker interface stays the same. |
