---
type: job-map
id: job.office-staff.schedule-and-dispatch
persona: office-staff
owner: Alex ze PM
source:
  - https://getserviceminder.com/use-cases/franchisees
  - https://getserviceminder.com/platform/mobile-app
  - https://getserviceminder.com/pricing
  - company-os/strategy/non-goals.md
  - company-os/semantic/metrics.yaml
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Job map: office staff schedule and dispatch a job

**Synthetic job map. A hypothesis, never evidence (Q-F2).** Ulwick-style structure, no interviews, no importance or satisfaction data (doc 19, Opportunity Score is disabled). Persona: [[office-staff]].

**Job statement:** get a booked job onto the right crew's calendar, and keep the customer informed until the crew arrives.

**Demo coverage:** partial. Jobs exist from backlog A2, and lead routing from A5. Fleet routing and GeoZone scheduling are non-goals ([[strategy/non-goals]]), so most steps below describe the real product, not the demo.

## Job steps

| Step | What office staff do (hypothesis) | Grounding |
|---|---|---|
| Define | Capture what the customer needs, where, and when | Lead capture to schedule: /use-cases/franchisees |
| Locate | Find a crew with the right skills and free time near the job | Crew-to-location matching: /use-cases/franchisees |
| Prepare | Check the job belongs to this location's territory | "No lead falls through the gap": /use-cases/franchisees; backlog A5 |
| Confirm | Book the slot and confirm it with the customer | Automated engagement: /use-cases/franchisees |
| Execute | Dispatch the crew and sync the crew's calendar | Calendar sync: /use-cases/franchisees |
| Monitor | Watch the day for late or overrunning jobs | iPad "command center": /platform/mobile-app |
| Modify | Reschedule or reassign when the day changes, and tell the customer | Text, email, voice notices: /use-cases/franchisees |
| Conclude | Hand the completed job to billing | Invoices from completed jobs: /platform/pay |

## Desired outcomes

| ID | Desired outcome (hypothesis) | Step | Metric |
|---|---|---|---|
| job.office-staff.schedule-and-dispatch.o1 | Minimize the likelihood that a lead in the location's territory is never booked as a job | Define | `m.lead_conversion` |
| job.office-staff.schedule-and-dispatch.o2 | Minimize the time it takes to assign a crew to a new job | Locate | metric: none yet |
| job.office-staff.schedule-and-dispatch.o3 | Minimize the likelihood that a crew is booked for two jobs at once | Execute | metric: none yet |
| job.office-staff.schedule-and-dispatch.o4 | Minimize the likelihood that a customer isn't told about a reschedule | Modify | metric: none yet |
| job.office-staff.schedule-and-dispatch.o5 | Minimize the number of required fields that block a booking on a busy day | Confirm | metric: none yet |

## How this is used
Referenced from an intent's `job` field. Outcomes with a semantic ID are measured at G5 (doc 11 §3.1). An intent that needs a scheduling feature outside the non-goals must change [[strategy/non-goals]] first.

URLs above are paths on https://getserviceminder.com.
