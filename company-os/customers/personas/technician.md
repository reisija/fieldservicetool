---
type: persona
owner: Alex ze PM
source:
  - https://getserviceminder.com/use-cases/for-service-technicians
  - https://getserviceminder.com/platform/mobile-app
  - https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Persona: Technician / crew member

**Synthetic persona. A hypothesis, never evidence (Q-F2).**

**Who (hypothesis):** field worker for one location, phone-first, often with poor signal.

## Jobs to be done
| Job | Public signal |
|---|---|
| See today's jobs in priority order, get new assignments | /use-cases/for-service-technicians |
| Follow required steps that can't be skipped | Custom checklists per job type: /use-cases/for-service-technicians |
| Document work with photos tied to the job | Same URL |
| Collect payment on site (card, ACH, wallet) | Same URL; /platform/mobile-app |
| Work with zero signal and sync later | "Start and finish jobs even with zero cell signal": /platform/mobile-app |

## Risk the site names (sourced)
If the app is clunky, crews revert to paper and side tools (question 9 on /10-questions…).

## Demo relevance (inferred)
The demo has no mobile app (see [[strategy/non-goals]]). The UX seat still uses this persona for job-completion and offline edge states in API design (e.g. idempotent payment recording on retry).

URLs above are paths on https://getserviceminder.com.
