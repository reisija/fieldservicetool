// Acceptance check (protected after G3, P10/P16). Scenario: Existing A1 rows read back with null contact fields
// Requested path: demo-app/test/acceptance/add-location-contact-details.1.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb } from '../../src/db.ts';

test('A1 rows have null contact columns after 0003', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, F] = [u(), u(), u()];
  try {
    await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
    await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P, 'A']);
    await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [F, A, P, 'F']);
    const { rows } = await db.query<Record<string, unknown>>('select phone, address_line1, address_line2, address_city, address_region, address_postal_code, address_country, contact_updated_at from franchisees where id = $1', [F]);
    assert.equal(rows.length, 1);
    for (const v of Object.values(rows[0])) assert.equal(v, null);
  } finally {
    await db.close();
  }
});

