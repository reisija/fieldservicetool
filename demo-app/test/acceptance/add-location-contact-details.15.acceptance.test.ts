// Acceptance check (protected after G3, P10/P16). Scenario: DB CHECK rejects bad phone and partial address
// Requested path: demo-app/test/acceptance/add-location-contact-details.15.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb, withTenant } from '../../src/db.ts';

test('DB CHECKs reject invalid phone and partial address with 23514', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, F] = [u(), u(), u()];
  try {
    await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
    await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P, 'A']);
    await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [F, A, P, 'F']);
    const is23514 = (e: unknown) => (e as { code?: string }).code === '23514';
    await assert.rejects(withTenant(db, { tenantId: F }, (tx) => tx.query("update franchisees set phone = '12345' where id = $1", [F])), is23514);
    await assert.rejects(withTenant(db, { tenantId: F }, (tx) => tx.query("update franchisees set address_city = 'Plano' where id = $1", [F])), is23514);
    await assert.rejects(withTenant(db, { tenantId: F }, (tx) => tx.query("update franchisees set address_line1 = 'a', address_city = 'b', address_region = 'c', address_postal_code = 'd', address_country = 'us' where id = $1", [F])), is23514);
  } finally {
    await db.close();
  }
});

