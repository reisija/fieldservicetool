// Acceptance check (protected after G3, P10/P16). Scenario: Tenant id check matches checkTenant
// Requested path: demo-app/test/acceptance/add-locations-page.10.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

test('isTenantId accepts only an anchored uuid', async () => {
  const view = await import(pathToFileURL(join(import.meta.dirname, '../../src/web/locations-view.js')).href);
  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  assert.equal(view.isTenantId(id), true);
  assert.equal(view.isTenantId(id.toUpperCase()), true);
  assert.equal(view.isTenantId(''), false);
  assert.equal(view.isTenantId(` ${id}x`), false);
  assert.equal(view.isTenantId(`${id}, ${id}`), false);
});

