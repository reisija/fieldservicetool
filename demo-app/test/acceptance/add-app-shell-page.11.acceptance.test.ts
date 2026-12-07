// Acceptance check (protected after G3, P10/P16). Scenario: Healthy response gives ok
// Requested path: demo-app/test/acceptance/add-app-shell-page.11.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = join(import.meta.dirname, '../..');

test('badgeState ok only for ok + status ok', async () => {
  const { badgeState } = await import(pathToFileURL(join(ROOT, 'src/web/badge.js')).href);
  assert.deepEqual(badgeState({ ok: true, text: '{"status":"ok","db":"ok"}' }), { state: 'ok', label: 'status ok' });
});

