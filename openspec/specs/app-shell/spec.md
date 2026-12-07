# app-shell Specification

## Purpose
TBD - created by archiving change add-app-shell-page. Update Purpose after archive.
## Requirements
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

### Requirement: JSON API routes unchanged
The server MUST keep `GET /health` returning 200 `application/json` with body `{"status":"ok","db":"ok"}`, MUST keep unknown paths (including `HEAD /` and `GET /index.html`) returning 404 `{"error":"not_found"}`, and `listRoutes()` MUST NOT include page routes.

#### Scenario: Health stays byte-identical
- **WHEN** a client sends `GET /health`
- **THEN** the response is 200 with `content-type` `application/json` and the body text is exactly `{"status":"ok","db":"ok"}`

#### Scenario: Undefined page paths stay JSON 404
- **WHEN** a client sends `HEAD /` and `GET /index.html`
- **THEN** both responses are 404 with `content-type` `application/json`, and the `GET /index.html` body is exactly `{"error":"not_found"}`

#### Scenario: listRoutes lists only JSON API routes
- **WHEN** `listRoutes()` is called
- **THEN** it includes `GET /health` and does not include `GET /` or `GET /badge.js`

### Requirement: Token-only theming
The shell stylesheet SHALL define all 12 DESIGN.md@1 color tokens with their light hex values in a single `:root { ... }` block and their dark hex values in a single `@media (prefers-color-scheme: dark) { :root { ... } }` block, and hex color literals MUST NOT appear anywhere else in the `<style>` element.

#### Scenario: All tokens defined in both themes
- **WHEN** the `<style>` content of `src/web/index.html` is parsed
- **THEN** the light `:root` block sets each of the 12 tokens to its DESIGN.md@1 light value and the dark `:root` block sets each to its DESIGN.md@1 dark value

#### Scenario: No hex outside token blocks
- **WHEN** both token blocks are removed from the `<style>` content
- **THEN** no match of `#[0-9a-fA-F]{3,8}\b` remains

#### Scenario: Badge colors use tokens and color-mix tints
- **WHEN** the `<style>` content is read
- **THEN** it contains `color-mix(in srgb, var(--color-success) 12%, transparent)` and `color-mix(in srgb, var(--color-danger) 12%, transparent)`, and the rule for `[data-state="unknown"]` uses `var(--color-text-secondary)`, `var(--color-surface)` and `var(--color-border)`

### Requirement: Narrow-screen layout proxy
The shell stylesheet MUST set `box-sizing: border-box`, MUST set `overflow-wrap: anywhere` on text, and MUST NOT declare any `width` or `min-width` larger than 360px; actual rendering at 360px stays UNVERIFIED (P15) without a browser check.

#### Scenario: Static 360px proxy holds
- **WHEN** the `<style>` content is read
- **THEN** it contains `box-sizing: border-box` and `overflow-wrap: anywhere`, and every `width:` or `min-width:` value in px is at most 360

### Requirement: Badge state decision
The pure function `badgeState(outcome)` exported from `src/web/badge.js` SHALL return `{ state: 'ok', label: 'status ok' }` only when `outcome.ok === true` and `outcome.text` parses as JSON whose `status` is `'ok'`, and SHALL return `{ state: 'error', label: 'status error' }` for every other outcome; the module MUST also export `LOADING_LABEL = 'checking status'`, shown while the fetch is pending.

#### Scenario: Healthy response gives ok
- **WHEN** `badgeState({ ok: true, text: '{"status":"ok","db":"ok"}' })` is called
- **THEN** it returns `{ state: 'ok', label: 'status ok' }`

#### Scenario: Every failure gives error
- **WHEN** `badgeState` is called with `{ rejected: true }`, `{ ok: false, text: '{"error":"internal"}' }`, `{ ok: true, text: '<html>' }`, and `{ ok: true, text: '{"status":"degraded"}' }`
- **THEN** each call returns `{ state: 'error', label: 'status error' }`, and `LOADING_LABEL` equals `checking status`

### Requirement: Shell nav links to Locations
The A0 shell at `GET /` SHALL render its nav as exactly `<nav><a href="/locations">Locations</a></nav>`.

#### Scenario: Shell nav has exactly one link to /locations
- **WHEN** a client sends `GET /`
- **THEN** the HTML contains `<nav><a href="/locations">Locations</a></nav>` and the nav contains exactly one `<a`

