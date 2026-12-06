---
type: job-map
id: job.technician.complete-job-on-site
persona: technician
owner: Alex ze PM
source:
  - https://getserviceminder.com/use-cases/for-service-technicians
  - https://getserviceminder.com/platform/mobile-app
  - https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/
  - company-os/domain/money.md
  - company-os/semantic/metrics.yaml
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Job map: technician completes a job on site

**Synthetic job map. A hypothesis, never evidence (Q-F2).** Ulwick-style structure, no interviews, no importance or satisfaction data (doc 19, Opportunity Score is disabled). Persona: [[technician]].

**Job statement:** finish the work at the customer's site, prove it was done, and leave with the job recorded as complete.

**Demo coverage:** API only. The demo has no mobile app or offline sync ([[strategy/non-goals]]). The UX seat uses this map for job-completion and retry edge states in API design (backlog A2).

## Job steps

| Step | What the technician does (hypothesis) | Grounding |
|---|---|---|
| Define | See today's jobs in priority order | /use-cases/for-service-technicians |
| Locate | Get to the site, with the customer notified en route | En route notifications: /use-cases/for-service-technicians |
| Prepare | Open the job's checklist for its job type | Custom checklists per job type: /use-cases/for-service-technicians |
| Confirm | Confirm the scope with the customer before starting | hypothesis |
| Execute | Do the work and follow the required steps | Steps that can't be skipped: /use-cases/for-service-technicians |
| Monitor | Take photos tied to the job as work progresses | Photos tied to the job: /use-cases/for-service-technicians |
| Modify | Record extra work or a changed scope | hypothesis |
| Conclude | Mark the job complete and collect payment, even with no signal | Zero-signal completion: /platform/mobile-app; M3 in [[domain/money]] |

## Desired outcomes

| ID | Desired outcome (hypothesis) | Step | Metric |
|---|---|---|---|
| job.technician.complete-job-on-site.o1 | Minimize the likelihood that a required checklist step is skipped | Execute | metric: none yet |
| job.technician.complete-job-on-site.o2 | Minimize the likelihood that a finished job is not recorded as completed | Conclude | `m.jobs_completed` |
| job.technician.complete-job-on-site.o3 | Minimize the likelihood of losing work recorded while offline | Conclude | metric: none yet |
| job.technician.complete-job-on-site.o4 | Minimize the time it takes to collect payment on site | Conclude | metric: none yet |
| job.technician.complete-job-on-site.o5 | Minimize the likelihood that crews fall back to paper because the app is slower | Execute | metric: none yet (risk named in question 9 on /10-questions…) |

## How this is used
Referenced from an intent's `job` field. Outcomes with a semantic ID are measured at G5 (doc 11 §3.1).

URLs above are paths on https://getserviceminder.com.
