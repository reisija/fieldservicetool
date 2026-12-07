# locations-page Specification

## Purpose
TBD - created by archiving change add-locations-page. Update Purpose after archive.
## Requirements
### Requirement: Locations page routes
The server SHALL serve `GET /locations` as `text/html; charset=utf-8` and `GET /locations.js` and `GET /locations-view.js` as `text/javascript; charset=utf-8` through `page()`, and `listRoutes()` MUST NOT list them.

#### Scenario: Locations page and scripts are served
- **WHEN** a client sends `GET /locations`, `GET /locations.js` and `GET /locations-view.js` with no `x-tenant-id`
- **THEN** each returns 200 with its content type, the HTML contains one `<script type="module" src="/locations.js"></script>`, a `<table`, a `<dialog` and `<nav><a href="/locations" aria-current="page">Locations</a></nav>`, and `GET /locations/` returns 404

#### Scenario: Locations page routes are not JSON API routes
- **WHEN** `listRoutes()` is called
- **THEN** it contains none of `GET /locations`, `GET /locations.js`, `GET /locations-view.js` and still contains `GET /health`

### Requirement: Page uses only the existing franchisee API
The page script MUST call only paths starting with `/franchisees` and MUST send `POST /franchisees` with body `{franchisorId: actingTenantId, name}`, with no `franchisorId` input in the HTML.

#### Scenario: Page calls only the existing franchisee API
- **WHEN** `locations.js` and `locations.html` are scanned
- **THEN** every `fetch(` literal path starts with `/franchisees`, `let actingTenantId` and `franchisorId: actingTenantId` appear, and no `name="franchisorId"` appears

#### Scenario: Locations of one franchisor are invisible to another
- **WHEN** the documented setup creates franchisors F1 and F2 with 2 locations each through the API and `GET /franchisees` is called as F1, as F2 and as one of F1's locations
- **THEN** F1 gets exactly its 2 rows (fewer than 100), F2's list contains none of them, and the location gets exactly 1 row equal to itself

#### Scenario: Unknown tenant gets an empty list and a not_found create
- **WHEN** a random valid uuid that is no tenant calls `GET /franchisees` and `POST /franchisees` with itself as `franchisorId`
- **THEN** the list is 200 `[]` and the create is 404 `{"error":"not_found"}`

#### Scenario: List items carry no contact keys
- **WHEN** a franchisee has phone and address set and its franchisor calls `GET /franchisees`
- **THEN** no list item has a `phone` key or any key starting with `address`

#### Scenario: UI state strings are present
- **WHEN** `locations.html` and `locations.js` are read
- **THEN** each string in the design.md states table appears literally

