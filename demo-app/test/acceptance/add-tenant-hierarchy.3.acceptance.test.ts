// Acceptance check (protected after G3, P10/P16). Scenario: Forbidden statements are denied
// Requested path: demo-app/test/acceptance/tenancy-privileges.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb, withTenant } from '../../src/db.ts';

const denied = (e: unknown) => {
  const err = e as { code?: string; message?: string };
  return err?.code === '42501' || /permission denied/i.test(String(err?.message));
};

test('app cannot update/delete tenant tables or insert portfolios', async () => {
  const db = await openDb();
  await migrate(db);
  const P1 = u();
  const A = u();
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P1, 'P1']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P1, 'A']);
  await db.query('insert into franchisees (franchisor_id, portfolio_id, name) values ($1, $2, $3)', [A, P1, 'A1']);
  try {
    const stmts: Array<[string, unknown[]]> = [];
    for (const t of ['portfolios', 'franchisors', 'franchisees']) {
      stmts.push([`update ${t} set name = $1`, ['x']], [`delete from ${t}`, []]);
    }
    stmts.push(['insert into portfolios (name) values ($1)', ['x']]);
    for (const tenantId of [P1, A]) {
      for (const [sql, params] of stmts) {
        await assert.rejects(withTenant(db, { tenantId }, (tx) => tx.query(sql, params)), denied, `${tenantId}: ${sql}`);
      }
    }
    const n = await db.query<{ p: number; f: number; e: number }>(
      'select (select count(*)::int from portfolios) as p, (select count(*)::int from franchisors) as f, (select count(*)::int from franchisees) as e');
    assert.deepEqual(n.rows[0], { p: 1, f: 1, e: 1 });
  } finally {
    await db.close();
  }
});

