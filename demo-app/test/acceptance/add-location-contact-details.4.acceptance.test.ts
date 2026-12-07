// Acceptance check (protected after G3, P10/P16). Scenario: Database CHECKs back up validation without leaking values
// Requested path: demo-app/test/acceptance/add-location-contact-details.4.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb } from '../../src/db.ts';
import { updateContact } from '../../src/tenancy/repo.ts';

test('DB CHECKs reject bad data and repo maps 23514 without echoing input', async () => {
  const db = await openDb();
  try {
    await migrate(db);
    const [P, A, E] = [u(), u(), u()];
    await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
    await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P, 'f']);
    await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, A, P, 'e']);
    const is23514 = (e: { code?: string }) => e.code === '23514';
    await assert.rejects(db.query("update franchisees set phone = '5550100' where id = $1", [E]), is23514);
    await assert.rejects(db.query("update franchisees set address_city = 'Plano' where id = $1", [E]), is23514);
    await assert.rejects(db.query("update franchisees set address_line2 = 'x' where id = $1", [E]), is23514);
    await assert.rejects(db.query("update franchisees set address_line1 = 'a', address_city = 'b', address_region = 'c', address_postal_code = 'D', address_country = 'usa' where id = $1", [E]));
    const captured: string[] = [];
    const ow = process.stdout.write.bind(process.stdout);
    const ew = process.stderr.write.bind(process.stderr);
    process.stdout.write = ((c: unknown, ...r: unknown[]) => { captured.push(String(c)); return ow(c as string, ...(r as [])); }) as typeof process.stdout.write;
    process.stderr.write = ((c: unknown, ...r: unknown[]) => { captured.push(String(c)); return ew(c as string, ...(r as [])); }) as typeof process.stderr.write;
    let out: unknown;
    try {
      out = await updateContact(db, E, E, { phone: 'not-a-phone-4242' });
    } finally {
      process.stdout.write = ow;
      process.stderr.write = ew;
    }
    assert.deepEqual(out, { errors: [{ field: 'phone', code: 'e164' }] });
    assert.ok(!JSON.stringify(out).includes('4242'));
    assert.ok(!captured.join('').includes('not-a-phone-4242'));
    const row = (await db.query<{ phone: string | null }>('select phone from franchisees where id = $1', [E])).rows[0];
    assert.equal(row.phone, null);
  } finally {
    await db.close();
  }
});

