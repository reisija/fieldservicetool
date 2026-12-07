// Acceptance check (protected after G3, P10/P16). Scenario: Page calls only the existing franchisee API
// Requested path: demo-app/test/acceptance/add-locations-page.3.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const WEB = join(import.meta.dirname, '../../src/web');

test('page fetches only /franchisees paths and posts the acting tenant as franchisorId', () => {
  const html = readFileSync(join(WEB, 'locations.html'), 'utf8');
  const js = readFileSync(join(WEB, 'locations.js'), 'utf8');
  const paths = [...js.matchAll(/fetch\(\s*[`'"]([^`'"]*)/g)].map((m) => m[1]);
  assert.ok(paths.length >= 1);
  for (const p of paths) assert.ok(p.startsWith('/franchisees'), p);
  assert.match(js, /let actingTenantId\b/);
  assert.match(js, /franchisorId:\s*actingTenantId\b/);
  assert.ok(!/name="franchisorId"/.test(html));
});

