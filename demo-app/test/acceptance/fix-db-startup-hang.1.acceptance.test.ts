// Acceptance check (protected after G3, P10/P16). Scenario: Sync test before openDb, migrate and query does not hang
// Requested path: demo-app/test/fixtures/db-startup.fixture.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb, migrate } from '../../src/db.ts';

test('sync test runs first', () => {
  assert.equal(1 + 1, 2);
});

test('openDb, migrate, query', async () => {
  const db = await openDb();
  await migrate(db);
  const r = await db.query<{ one: number }>('select 1 as one');
  assert.equal(r.rows[0].one, 1);
  await db.close();
});

