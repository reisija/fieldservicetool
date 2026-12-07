// Acceptance check (protected after G3, P10/P16). Scenario: UI state strings are present
// Requested path: demo-app/test/acceptance/add-locations-page.13.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const WEB = join(import.meta.dirname, '../../src/web');

test('every design.md state string appears in the page source', () => {
  const src = ['locations.html', 'locations.js'].map((f) => readFileSync(join(WEB, f), 'utf8')).join('\n');
  for (const s of [
    'Choose a tenant to act as.',
    'Enter a valid tenant id.',
    'Demo only, not authentication',
    'Loading locations…',
    'No locations to show for this id.',
    "Couldn't load locations. Try again.",
    'Retry',
    'Locations are added by your franchisor.',
    'This page supports franchisor or location ids only',
    'Saving…',
    'Location added.',
    "This id can't add locations.",
    'Loading contact details…',
    "Couldn't save. Your changes are still in the form.",
    'Contact details saved for',
    'Clear phone and address for',
    "This can't be undone.",
    'Clearing…',
    'Contact details cleared for',
    'aria-busy',
  ]) {
    assert.ok(src.includes(s), `missing ${s}`);
  }
});

