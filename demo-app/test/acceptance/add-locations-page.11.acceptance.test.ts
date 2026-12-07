// Acceptance check (protected after G3, P10/P16). Scenario: Franchisee self view
// Requested path: demo-app/test/acceptance/add-locations-page.11.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const F = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

test('isSelfFranchisee is true only for exactly one row equal to the acting id', async () => {
  const view = await import(pathToFileURL(join(import.meta.dirname, '../../src/web/locations-view.js')).href);
  const row = (id: string) => ({ id, name: 'L', franchisorId: F });
  assert.equal(view.isSelfFranchisee([row(A)], A), true);
  assert.equal(view.isSelfFranchisee([row(A)], F), false);
  assert.equal(view.isSelfFranchisee([row(A), row(B)], A), false);
  assert.equal(view.isSelfFranchisee([], A), false);
});

