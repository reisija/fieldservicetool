// Run in a child process: a failed startup must reject and still let the process exit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../../src/db.ts';

test('sync', () => {});

test('openDb rejects for a dataDir nested under a regular file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'db-startup-reject-'));
  const file = join(dir, 'not-a-dir');
  writeFileSync(file, 'x');
  try {
    await assert.rejects(openDb(join(file, 'sub')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
