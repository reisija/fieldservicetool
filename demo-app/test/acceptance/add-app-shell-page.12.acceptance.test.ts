// Acceptance check (protected after G3, P10/P16). Scenario: Every failure gives error
// Requested path: demo-app/test/acceptance/add-app-shell-page.12.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = join(import.meta.dirname, '../..');

test('badgeState error for every failure outcome; loading label defined', async () => {
  const mod = await import(pathToFileURL(join(ROOT, 'src/web/badge.js')).href);
  const err = { state: 'error', label: 'status error' };
  assert.deepEqual(mod.badgeState({ rejected: true }), err);
  assert.deepEqual(mod.badgeState({ ok: false, text: '{"error":"internal"}' }), err);
  assert.deepEqual(mod.badgeState({ ok: true, text: '<html>' }), err);
  assert.deepEqual(mod.badgeState({ ok: true, text: '{"status":"degraded"}' }), err);
  assert.equal(mod.LOADING_LABEL, 'checking status');
});

