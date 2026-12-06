// Acceptance check (protected after G3, P10/P16). Scenario: No context returns zero rows
// Requested path: demo-app/test/acceptance/tenancy-no-context.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb, withTenant } from '../../src/db.ts';

test('app role without tenant context sees 0 rows', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, P2, A, B, C, D] = [u(), u(), u(), u(), u(), u()];
  const parent: Record<string, string> = { [A]: P1, [B]: P1, [C]: P2, [D]: P2 };
  await db.query('insert into portfolios (id, name) values ($1, $2), ($3, $4)', [P1, 'P1', P2, 'P2']);
  for (const f of [A, B, C, D]) {
    await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [f, parent[f], 'f']);
    for (let i = 0; i < 2; i++) await db.query('insert into franchisees (franchisor_id, portfolio_id, name) values ($1, $2, $3)', [f, parent[f], 'e']);
  }
  try {
    const sql = 'select (select count(*)::int from portfolios) as p, (select count(*)::int from franchisors) as f, (select count(*)::int from franchisees) as e';
    const scoped = await withTenant(db, { tenantId: P1 }, (tx) => tx.query<{ p: number; f: number; e: number }>(sql));
    assert.deepEqual(scoped.rows[0], { p: 1, f: 2, e: 4 });
    const none = await db.transaction(async (tx) => {
      await tx.exec('set local role app');
      return tx.query<{ p: number; f: number; e: number }>(sql);
    });
    assert.deepEqual(none.rows[0], { p: 0, f: 0, e: 0 });
    assert.deepEqual((await db.query(sql)).rows[0], { p: 2, f: 4, e: 8 });
  } finally {
    await db.close();
  }
});

