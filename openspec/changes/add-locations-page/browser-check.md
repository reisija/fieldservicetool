# Manual browser check: add-locations-page (UNVERIFIED, P15)

Every item below is UNVERIFIED until a person runs it in a browser and ticks Pass or Fail.
This script contains no phone or address values. Do not write any into it or into the run notes.

Run by: ______  Date: ______  Browser and version: ______

## Setup

1. From the repo root, pick one data directory for both steps, for example `export DATA_DIR=/tmp/a10-check`.
2. Run `node demo-app/scripts/seed.ts`. It prints portfolio id **P**. Note it.
3. Start the server: `node demo-app/src/server.ts` (port 4500 unless `PORT` is set).
4. Create two franchisors with `x-tenant-id: P`:
   `curl -s -X POST localhost:4500/franchisors -H 'content-type: application/json' -H 'x-tenant-id: P' -d '{"portfolioId":"P","name":"Brand One"}'`
   and the same with `"name":"Brand Two"`. Note the ids as **F1** and **F2**.
5. For each franchisor F, create two locations with `x-tenant-id: F`:
   `curl -s -X POST localhost:4500/franchisees -H 'content-type: application/json' -H 'x-tenant-id: F' -d '{"franchisorId":"F","name":"Location A"}'`
   and the same with `"name":"Location B"`. Note one of F1's location ids as **L1**.
6. Do not seed any contact values.
7. Open `http://localhost:4500/locations`.

- [ ] Pass - [ ] Fail: setup completed and the page shows `Choose a tenant to act as.`

## Checks

1. **360px stacking.** Set the viewport to 360px wide and act as F1. Rows render as stacked cards with a border, 8px radius and 16px gutter; no horizontal scroll.
   - [ ] Pass - [ ] Fail
2. **Tab order and visible focus.** From the address bar, press Tab through the page. Focus moves in on-screen reading order (top to bottom, left to right) and reaches every link, input and button, including each row's `Edit contact for <name>` and Clear buttons. Every focused control shows a visible focus ring.
   - [ ] Pass - [ ] Fail
3. **Escape closes the contact panel.** Open `Edit contact for <name>`, press Escape. The panel is removed and focus returns to the toggle, which has `aria-expanded="false"`.
   - [ ] Pass - [ ] Fail
4. **Cancel closes the contact panel.** Same as check 3 with the Cancel button.
   - [ ] Pass - [ ] Fail
5. **Dialog focus.** Click Clear on a row. The dialog shows `Clear phone and address for <name>? This can't be undone.` with Cancel focused. Cancel closes it and focus returns to Clear. Confirm shows `Clearing…`, then `Contact details cleared for <name>.`, and focus returns to Clear.
   - [ ] Pass - [ ] Fail
6. **Panel DOM clearing.** Type into a contact panel, close it, reopen it. In DevTools Elements, the closed panel is gone from the DOM and the reopened form shows only values returned by `GET /franchisees/:id`, not the typed values.
   - [ ] Pass - [ ] Fail
7. **Panel DOM clearing on tenant switch.** With a panel open as F1, act as F2. The table and the panel are removed before F2 rows appear.
   - [ ] Pass - [ ] Fail
8. **Tenant-switch race.** Paste F1, submit, then immediately paste F2 and submit (use DevTools network throttling "Slow 3G"). Only F2's 2 rows show; none of F1's rows appear at any point after the F2 load finishes.
   - [ ] Pass - [ ] Fail
9. **Add double-submit disabled.** With throttling on, act as F1, enter a name, click Add twice quickly. The button shows `Saving…` and is disabled; the Network tab shows exactly one `POST /franchisees`; `Location added.` appears and exactly one new row is appended.
   - [ ] Pass - [ ] Fail
10. **Field-error placement.** Open a contact panel, enter a phone not in international format and an address with a country code that is not 2 letters, then save. Each message appears next to its own input, in the danger color with an icon; each input has `aria-invalid="true"` and `aria-describedby` pointing at its message. Saving with all inputs empty puts `Enter a phone number or an address.` in the form-level status region.
    - [ ] Pass - [ ] Fail
11. **Network failure keeps input.** In DevTools set Offline, edit a contact panel, save. `Couldn't save. Your changes are still in the form.` appears and the typed values remain.
    - [ ] Pass - [ ] Fail
12. **Live-region announcements.** With a screen reader on (VoiceOver or NVDA), confirm these are announced: `Loading locations…`, `Location added.`, `Contact details saved for <name>.`, `Contact details cleared for <name>.`, `Enter a valid tenant id.`
    - [ ] Pass - [ ] Fail
13. **Load error and Retry.** Stop the server, act as F1. `Couldn't load locations. Try again.` and `Retry` show. Restart the server, click Retry; F1's rows load.
    - [ ] Pass - [ ] Fail
14. **Invalid tenant id.** Enter text that is not a uuid. `Enter a valid tenant id.` shows and the Network tab shows no request.
    - [ ] Pass - [ ] Fail
15. **Cross-tenant check.** Act as F1: exactly F1's locations. Act as F2: none of F1's locations. Act as L1: exactly 1 row (L1), Add location hidden, `Locations are added by your franchisor.` Act as P: no rows, Add hidden, `This page supports franchisor or location ids only`.
    - [ ] Pass - [ ] Fail
16. **Nothing leaks to URL or storage.** After checks 9 to 11, the address bar is still `/locations` with no query string, and DevTools Application shows nothing in Local Storage, Session Storage, Cookies or IndexedDB for the origin.
    - [ ] Pass - [ ] Fail

## Result

- [ ] All checks pass
- [ ] Any check fails (list the check numbers and what was seen, with no contact values): ______
