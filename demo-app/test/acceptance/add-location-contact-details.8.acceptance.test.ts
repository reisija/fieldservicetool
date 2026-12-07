// Acceptance check (protected after G3, P10/P16). Scenario: Location sets all fields and reads them back as export
// Requested path: demo-app/test/acceptance/add-location-contact-details.8.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

const ALL = ['phone', 'address_line1', 'address_line2', 'address_city', 'address_region', 'address_postal_code', 'address_country'];

test('PATCH sets and normalises; GET exports; audit holds names only', async () => {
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
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : undefined };
  };
  try {
    const body = { phone: '+15550100777', address: { line1: 'ZZTEST STREET 1', line2: 'Suite 9', city: 'Plano', region: 'TX', postalCode: ' k1a 0b6 ', country: 'ca' } };
    const r = await call('PATCH', `/franchisees/${E}/contact`, E, body);
    assert.equal(r.status, 200);
    assert.equal(r.json.id, E);
    assert.equal(r.json.contact.phone, '+15550100777');
    assert.deepEqual(r.json.contact.address, { line1: 'ZZTEST STREET 1', line2: 'Suite 9', city: 'Plano', region: 'TX', postalCode: 'K1A 0B6', country: 'CA' });
    assert.equal(typeof r.json.contact.updatedAt, 'string');
    for (const t of [E, A, P]) {
      const g = await call('GET', `/franchisees/${E}`, t);
      assert.equal(g.status, 200);
      assert.deepEqual(g.json, r.json);
    }
    const rows = (await db.query('select franchisee_id, franchisor_id, portfolio_id, actor_tenant_id, action, changed_fields from franchisee_contact_audit')).rows;
    assert.deepEqual(rows, [{ franchisee_id: E, franchisor_id: A, portfolio_id: P, actor_tenant_id: E, action: 'set', changed_fields: ALL }]);
    const r2 = await call('PATCH', `/franchisees/${E}/contact`, A, { address: null });
    assert.equal(r2.status, 200);
    assert.equal(r2.json.contact.phone, '+15550100777');
    assert.equal(r2.json.contact.address, null);
    const last = (await db.query<{ actor_tenant_id: string; changed_fields: string[] }>("select actor_tenant_id, changed_fields from franchisee_contact_audit where actor_tenant_id = $1", [A])).rows;
    assert.deepEqual(last, [{ actor_tenant_id: A, changed_fields: ALL.slice(1) }]);
    const dump = (await db.query<{ t: string }>('select row_to_json(a)::text as t from franchisee_contact_audit a')).rows.map((x) => x.t).join('');
    for (const s of ['5550100777', 'ZZTEST', 'K1A', 'Plano']) assert.ok(!dump.includes(s), s);
  } finally {
    server.close();
    await db.close();
  }
});

