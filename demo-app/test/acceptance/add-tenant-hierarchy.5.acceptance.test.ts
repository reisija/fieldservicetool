// Acceptance check (protected after G3, P10/P16). Scenario: Mismatched portfolio rejected
// Requested path: demo-app/test/acceptance/tenancy-fk-drift.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb } from '../../src/db.ts';

test('composite FK rejects a franchisee whose portfolio differs from its franchisor', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, P2, A] = [u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2), ($3, $4)', [P1, 'P1', P2, 'P2']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P1, 'A']);
  try {
    await assert.rejects(
      db.query('insert into franchisees (franchisor_id, portfolio_id, name) values ($1, $2, $3)', [A, P2, 'x']),
      (e: unknown) => {
        const err = e as { code?: string; message?: string };
        return err?.code === '23503' || /foreign key/i.test(String(err?.message));
      });
    const { rows } = await db.query<{ n: number }>('select count(*)::int as n from franchisees');
    assert.equal(rows[0].n, 0);
  } finally {
    await db.close();
  }
});

