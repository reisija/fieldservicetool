// Acceptance check (protected after G3, P10/P16). Scenario: Portfolio-wide list is unsupported
// Requested path: demo-app/test/acceptance/add-locations-page.12.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const F1 = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const F2 = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const P = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

test('isUnsupportedList flags lists not owned by the acting franchisor', async () => {
  const view = await import(pathToFileURL(join(import.meta.dirname, '../../src/web/locations-view.js')).href);
  const row = (id: string, franchisorId: string) => ({ id, name: 'L', franchisorId, portfolioId: P });
  assert.equal(view.isUnsupportedList([row(A, F1), row(B, F2)], P), true);
  assert.equal(view.isUnsupportedList([row(A, F1), row(B, F1)], F1), false);
  assert.equal(view.isUnsupportedList([row(A, F1)], A), false);
  assert.equal(view.isUnsupportedList([], P), false);
});

