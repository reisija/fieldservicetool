// Acceptance check (protected after G3, P10/P16). Scenario: Immutable A1 columns stay immutable
// Requested path: demo-app/test/acceptance/add-location-contact-details.3.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb, withTenant } from '../../src/db.ts';

test('app cannot update name or franchisor_id', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, B, F] = [u(), u(), u(), u()];
  try {
    await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
    await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3), ($4, $2, $5)', [A, P, 'A', B, 'B']);
    await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [F, A, P, 'F']);
    const is42501 = (e: unknown) => (e as { code?: string }).code === '42501';
    await assert.rejects(withTenant(db, { tenantId: F }, (tx) => tx.query("update franchisees set name = 'x' where id = $1", [F])), is42501);
    await assert.rejects(withTenant(db, { tenantId: A }, (tx) => tx.query('update franchisees set franchisor_id = $2 where id = $1', [F, B])), is42501);
  } finally {
    await db.close();
  }
});

