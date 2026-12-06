// Acceptance check (protected after G3, P10/P16). Scenario: Policy text guard
// Requested path: demo-app/test/acceptance/tenancy-policy-text.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate, openDb } from '../../src/db.ts';

test('policies are flat column comparisons that never read app.role', async () => {
  const db = await openDb();
  await migrate(db);
  try {
    const { rows } = await db.query<{ t: string; cmd: string; q: string; w: string }>(
      `select tablename as t, cmd, coalesce(qual, '') as q, coalesce(with_check, '') as w from pg_policies
       where schemaname = 'public' and tablename in ('portfolios','franchisors','franchisees')`);
    for (const t of ['portfolios', 'franchisors', 'franchisees']) {
      assert.ok(rows.some((r) => r.t === t && (r.cmd === 'SELECT' || r.cmd === 'ALL')), `${t} has a SELECT policy`);
    }
    for (const r of rows) {
      for (const text of [r.q, r.w]) {
        assert.ok(!text.includes('app.role'), `${r.t}: reads app.role`);
        assert.ok(!/\bselect\b/i.test(text), `${r.t}: contains a subquery`);
        assert.ok(!new RegExp(`\\b${r.t}\\b`).test(text), `${r.t}: references its own table`);
        assert.notEqual(text.replace(/[()\s]/g, ''), 'true', `${r.t}: literal true policy`);
      }
    }
    assert.ok(!rows.some((r) => r.t === 'portfolios' && (r.cmd === 'INSERT' || r.cmd === 'ALL')), 'portfolios has no INSERT policy');
  } finally {
    await db.close();
  }
});

