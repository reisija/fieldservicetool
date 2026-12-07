// Acceptance check (protected after G3, P10/P16). Scenario: Only contact columns are updatable by app
// Requested path: demo-app/test/acceptance/add-location-contact-details.3.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb, withTenant } from '../../src/db.ts';

test('app cannot update name, franchisor_id or portfolio_id after 0003', async () => {
  const db = await openDb();
  try {
    await migrate(db);
    const [P, A, B, E] = [u(), u(), u(), u()];
    await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
    await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $3, $4), ($2, $3, $4)', [A, B, P, 'f']);
    await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, A, P, 'e']);
    const cases: Array<[string, string]> = [['name', 'x'], ['franchisor_id', B], ['portfolio_id', P]];
    for (const tenant of [A, E]) {
      for (const [col, val] of cases) {
        await assert.rejects(
          withTenant(db, { tenantId: tenant }, (tx) => tx.query(`update franchisees set ${col} = $2 where id = $1`, [E, val])),
          (e: { code?: string }) => e.code === '42501',
          `${col} as ${tenant}`,
        );
      }
    }
    const row = (await db.query<{ name: string; franchisor_id: string }>('select name, franchisor_id from franchisees where id = $1', [E])).rows[0];
    assert.deepEqual(row, { name: 'e', franchisor_id: A });
  } finally {
    await db.close();
  }
});

