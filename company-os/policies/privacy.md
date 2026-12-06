---
type: policy
pack: privacy
owner: Alex ze PM
source:
  - docs/12-governance-traceability.md §9
  - docs/12-governance-traceability.md §9.3
  - https://gdpr-info.eu/art-22-gdpr/
  - company-os/nfr-baseline.md#privacy
  - https://getserviceminder.com/privacy
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Policy pack: privacy

Applies when the change has the label `pii` (P23). Jurisdictions (GDPR, PIPEDA, CCPA/CPRA, Quebec Law 25) are **hypotheses until legal confirms** (Q-I1). The demo holds only synthetic personal data.

| Rule | Requirement | Stage | Check |
|---|---|---|---|
| `privacy.inventory` | design.md has a **Data inventory**: every personal-data field, its source, and where it is stored | spec (readiness) | deterministic (section present) + privacy reviewer |
| `privacy.classification` | Every new column carries `-- class: pii\|sensitive\|internal\|public`. An untagged column fails. | verify | deterministic |
| `privacy.purpose` | Each `pii` or `sensitive` field states its purpose and lawful basis | spec, review | reviewer-judged (privacy) |
| `privacy.retention` | Each field states a retention period. Financial records follow the money retention rule. | spec, review | reviewer-judged (privacy) |
| `privacy.dsar` | Deletion and export paths exist for the data subject, or the spec says why the data is exempt | spec, review | reviewer-judged (privacy) |
| `privacy.consent` | Data that needs consent records it, with a timestamp and a withdrawal path | spec, review | reviewer-judged (privacy) |
| `privacy.residency` | The storage region is stated. No new cross-border transfer without a G2 decision. | spec | reviewer-judged (privacy) |
| `privacy.no-pii-in-logs` | Logs and analytics events carry IDs, not names, emails, phones, or addresses | verify, review | deterministic (log lint) + reviewer |

A violation blocks the stage (doc 12 §4).

## Digital twins of people (doc 12 §9.3)

These rules apply to the factory itself, not to a labelled change. A twin models how one employee decides, which is profiling (GDPR Art. 4(4), Art. 22). The legal reading is a hypothesis until legal confirms (Q-I1).

| Rule | Requirement | Where | Check |
|---|---|---|---|
| `privacy.twin.consent` | A twin exists only for a person with `twin.consent: true` in `org/people.json`. Withdrawing consent stops new suggestions. In jurisdictions with works councils (for example Germany, BetrVG §87(1) no. 6), their agreement comes first. PIPEDA consent applies to Canadian staff. | gate brief | deterministic (engine reads consent) |
| `privacy.twin.advisory` | A twin only suggests. It never decides, and no decision about the person is made from it (GDPR Art. 22, P28). | gate decision | deterministic (engine refuses `twin:` approvers and non-human actors) |
| `privacy.twin.minimal` | Inputs are only that person's factory decision records: gate decisions in `work/*/gates/` and PM notes in `work/*/pm-notes.json`. No chat, email, or meeting notes. | twin seat | deterministic (the engine builds the input) |
| `privacy.twin.visible` | The person can see every suggestion their twin made and its agreement rate (`work/*/twins/`, DiagMtrc28) | `work/` | manual in K0. A view, correct, and delete UI is deferred. |
| `privacy.twin.retention` | Retention of twin data is open (Q-I6) | n/a | none yet |
| `privacy.twin.synthetic` | Synthetic people (everyone except Alex ze PM in the POC) are never counted as evidence | metrics | reviewer-judged |

