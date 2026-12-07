## MODIFIED Requirements

### Requirement: Shell nav links to Locations
The A0 shell at `GET /` SHALL render its nav as exactly `<nav><a href="/locations">Locations</a></nav>`.

#### Scenario: Shell nav has exactly one link to /locations
- **WHEN** a client sends `GET /`
- **THEN** the HTML contains `<nav><a href="/locations">Locations</a></nav>` and the nav contains exactly one `<a`
