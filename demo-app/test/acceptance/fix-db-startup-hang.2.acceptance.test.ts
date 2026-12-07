// Acceptance check (protected after G3, P10/P16). Scenario: Failed startup rejects and does not keep the process alive
// Requested path: demo-app/test/fixtures/db-startup-reject.fixture.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../../src/db.ts';

test('sync test runs first', () => {
  assert.ok(true);
});

test('openDb with a dataDir under a regular file rejects', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'a8-'));
  const file = join(dir, 'not-a-dir');
  writeFileSync(file, 'x');
  await assert.rejects(openDb(join(file, 'pgdata')));
});

