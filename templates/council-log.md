---
id: council-log
version: 1
description: PM seat's synthesis across council rounds
appliesTo: [council]
fields:
  - { key: agreed, type: list }
  - { key: open, type: list, hint: "each: id, question, options[{label, heldBy[], argument}]" }
requiredSections: [Agreed, Open items, Requirements collected, Round history]
---
# Council log: {{title}}

## Agreed
- <decision> (supported by: <seats>)

## Open items
### O-1: <question>
| Option | Held by | Argument |
|---|---|---|

## Requirements collected
| Requirement | From seat | Type (functional / NFR / UX / data / analytics) |
|---|---|---|

## Round history
| Round | Seats invoked | Open items before → after | Cost |
|---|---|---|---|
