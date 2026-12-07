// Acceptance check (protected after G3, P10/P16). Scenario: Clear is complete and idempotent
// Requested path: demo-app/test/acceptance/add-location-contact-details.11.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

const ALL = ['phone', 'address_line1', 'address_line2', 'address_city', 'address_region', 'address_postal_code', 'address_country'];
const FULL = { phone: '+15550100777', address: { line1: 'ZZTEST STREET 1', line2: 'Suite 9', city: 'Plano', region: 'TX', postalCode: '75024', country: 'US' } };

test('DELETE contact clears all 7 fields, returns 204 each time and audits each call', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, E] = [u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P, 'f']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, A, P, 'e']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, tenant: string, body?: unknown) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-tenant-id': tenant }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, text: await res.text() };
  };
  try {
    assert.equal((await call('PATCH', `/franchisees/${E}/contact`, E, FULL)).status, 200);
    const d1 = await call('DELETE', `/franchisees/${E}/contact`, A);
    assert.equal(d1.status, 204);
    assert.equal(d1.text, '');
    const g = JSON.parse((await call('GET', `/franchisees/${E}`, E)).text);
    assert.equal(g.contact.phone, null);
    assert.equal(g.contact.address, null);
    assert.equal(typeof g.contact.updatedAt, 'string');
    const d2 = await call('DELETE', `/franchisees/${E}/contact`, E);
    assert.equal(d2.status, 204);
    assert.equal(d2.text, '');
    const row = (await db.query<Record<string, unknown>>(`select ${ALL.join(', ')} from franchisees where id = $1`, [E])).rows[0];
    for (const v of Object.values(row)) assert.equal(v, null);
    const clears = (await db.query<{ actor_tenant_id: string; changed_fields: string[] }>("select actor_tenant_id, changed_fields from franchisee_contact_audit where action = 'clear'")).rows;
    assert.equal(clears.length, 2);
    assert.deepEqual(new Set(clears.map((c) => c.actor_tenant_id)), new Set([A, E]));
    for (const c of clears) assert.deepEqual(c.changed_fields, ALL);
  } finally {
    server.close();
    await db.close();
  }
});

