## MODIFIED Requirements

### Requirement: Shell page at root
The server SHALL answer `GET /` with status 200, `content-type: text/html; charset=utf-8`, and a body containing `<html lang="en"`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, `<main`, a `<nav>` containing exactly `<a href="/locations">Locations</a>` (added by A10), the text `Mini franchise ops`, the text `Not signed in`, and a badge element `data-state="unknown"` with the label `status unknown`, sent as exactly one response.

#### Scenario: Root serves the static shell
- **WHEN** a client sends `GET /` with no headers
- **THEN** the response is 200 with `content-type` `text/html; charset=utf-8`, the body contains `<html lang="en"`, the viewport meta tag, `<main`, `<nav><a href="/locations">Locations</a></nav>`, `Mini franchise ops`, `Not signed in`, `data-state="unknown"` and `status unknown`, and `console.error` is not called

#### Scenario: Acting-as slot is a static stub
- **WHEN** a client sends `GET /` with header `x-tenant-id: 11111111-1111-1111-1111-111111111111`
- **THEN** the body still contains `Not signed in` and does not contain the tenant id

#### Scenario: Badge script is served
- **WHEN** a client sends `GET /badge.js`
- **THEN** the response is 200 with `content-type` `text/javascript; charset=utf-8`, the body contains `export function badgeState`, and the `GET /` body contains `<script type="module" src="/badge.js"></script>`

## ADDED Requirements

### Requirement: Shell nav links to Locations
The A0 shell at `GET /` SHALL render its nav as exactly `<nav><a href="/locations">Locations</a></nav>`.

#### Scenario: Shell nav has exactly one link to /locations
- **WHEN** a client sends `GET /`
- **THEN** the HTML contains `<nav><a href="/locations">Locations</a></nav>` and the nav contains exactly one `<a`
