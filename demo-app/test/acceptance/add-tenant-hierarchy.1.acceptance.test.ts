// Acceptance check (protected after G3, P10/P16). Scenario: Tenancy gate passes after migration
// Requested path: demo-app/test/acceptance/tenancy-schema-gate.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate, openDb } from '../../src/db.ts';
import { tenancyCheck } from '../../scripts/tenancy.ts';

test('tenancy gate passes and the three tables force RLS', async () => {
  const db = await openDb();
  await migrate(db);
  try {
    assert.deepEqual(await tenancyCheck(db), []);
    const { rows } = await db.query<{ t: string; rls: boolean; forced: boolean }>(
      `select relname as t, relrowsecurity as rls, relforcerowsecurity as forced from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and relname in ('portfolios','franchisors','franchisees') order by relname`);
    assert.deepEqual(rows, [
      { t: 'franchisees', rls: true, forced: true },
      { t: 'franchisors', rls: true, forced: true },
      { t: 'portfolios', rls: true, forced: true },
    ]);
  } finally {
    await db.close();
  }
});

