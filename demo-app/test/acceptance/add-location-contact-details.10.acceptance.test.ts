// Acceptance check (protected after G3, P10/P16). Scenario: Validation errors name the field and never echo input
// Requested path: demo-app/test/acceptance/add-location-contact-details.10.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('400 bodies carry field and code only and leave the row unchanged', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, E] = [u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P, 'f']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, A, P, 'e']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const patch = async (body: unknown) => {
    const res = await fetch(`${base}/franchisees/${E}/contact`, { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-tenant-id': E }, body: JSON.stringify(body) });
    return { status: res.status, text: await res.text() };
  };
  const addr = { line1: 'ZZTEST STREET 1', city: 'Plano', region: 'TX', country: 'US' };
  try {
    const a = await patch({ address: addr });
    assert.equal(a.status, 400);
    assert.deepEqual(JSON.parse(a.text), { errors: [{ field: 'address.postalCode', code: 'required_with_address' }] });
    assert.ok(!a.text.includes('ZZTEST') && !a.text.includes('Plano'));
    const p = await patch({ phone: '(972) 555-0100' });
    assert.equal(p.status, 400);
    assert.deepEqual(JSON.parse(p.text), { errors: [{ field: 'phone', code: 'e164' }] });
    for (const s of ['972', '555', '0100']) assert.ok(!p.text.includes(s), s);
    const long = await patch({ address: { ...addr, postalCode: 'ABCDEFGHIJKLMNOPQ' } });
    assert.equal(long.status, 400);
    assert.deepEqual(JSON.parse(long.text), { errors: [{ field: 'address.postalCode', code: 'too_long' }] });
    assert.ok(!long.text.includes('ABCDEFGH'));
    const row = (await db.query('select phone, address_line1, address_postal_code, contact_updated_at from franchisees where id = $1', [E])).rows[0];
    assert.deepEqual(row, { phone: null, address_line1: null, address_postal_code: null, contact_updated_at: null });
    assert.equal((await db.query<{ n: number }>('select count(*)::int as n from franchisee_contact_audit')).rows[0].n, 0);
    const ok = await patch({ address: { ...addr, postalCode: '  abcdefghijklmnop  ' } });
    assert.equal(ok.status, 200);
    assert.equal(JSON.parse(ok.text).contact.address.postalCode, 'ABCDEFGHIJKLMNOP');
  } finally {
    server.close();
    await db.close();
  }
});

