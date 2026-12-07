// Acceptance check (protected after G3, P10/P16). Scenario: Static privacy scan of the page
// Requested path: demo-app/test/acceptance/add-locations-page.14.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const WEB = join(import.meta.dirname, '../../src/web');

test('forms are post-only, contact inputs opt out of autofill, scripts avoid storage, URL and HTML sinks', () => {
  const html = readFileSync(join(WEB, 'locations.html'), 'utf8');
  const js = ['locations.js', 'locations-view.js'].map((f) => readFileSync(join(WEB, f), 'utf8')).join('\n');
  const forms = html.match(/<form\b[^>]*>/g) ?? [];
  assert.ok(forms.length >= 2, 'add form and contact form template');
  for (const f of forms) {
    assert.match(f, /\smethod="post"/);
    assert.ok(!/\saction=/.test(f), f);
  }
  assert.equal((html.match(/<script\b/g) ?? []).length, 1);
  const contact = html.match(/<input\b[^>]*\sname="(?:phone|address[^"]*)"[^>]*>/g) ?? [];
  assert.ok(contact.some((i) => /\sname="phone"/.test(i)));
  for (const i of contact) assert.match(i, /\sautocomplete="off"/);
  for (const t of ['localStorage', 'sessionStorage', 'document.cookie', 'indexedDB', 'caches.', 'pushState', 'replaceState', 'location.search', 'innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'URLSearchParams', 'sendBeacon', 'console.']) {
    assert.ok(!js.includes(t), t);
  }
});

