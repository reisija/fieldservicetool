---
type: policy
pack: privacy
owner: Alex ze PM
source:
  - docs/12-governance-traceability.md §9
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
