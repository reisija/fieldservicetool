// Run by test/db-startup.test.ts in a child process. A sync test before openDb() reproduced the A8 hang.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate, openDb } from '../../src/db.ts';

test('sync', () => {});

test('openDb, migrate, query, close', async () => {
  const db = await openDb();
  try {
    await migrate(db);
    const r = await db.query<{ one: number }>('select 1 as one');
    assert.equal(r.rows[0].one, 1);
  } finally {
    await db.close();
  }
});
