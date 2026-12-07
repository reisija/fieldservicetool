# locations-privacy Specification

## Purpose
TBD - created by archiving change add-locations-page. Update Purpose after archive.
## Requirements
### Requirement: Contact values stay out of URLs, storage and HTML sinks
Every form on the page MUST use `method="post"` with no `action`, contact inputs MUST set `autocomplete="off"`, and the page scripts MUST NOT use browser storage, history, URL-building, HTML-injection, beacon or console APIs.

#### Scenario: Static privacy scan of the page
- **WHEN** `locations.html`, `locations.js` and `locations-view.js` are scanned
- **THEN** at least 2 forms exist, all `method="post"` without `action`, the HTML has exactly 1 `<script`, every phone/address input has `autocomplete="off"`, and the scripts contain none of `localStorage`, `sessionStorage`, `document.cookie`, `indexedDB`, `caches.`, `pushState`, `replaceState`, `location.search`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `URLSearchParams`, `sendBeacon`, `console.`

