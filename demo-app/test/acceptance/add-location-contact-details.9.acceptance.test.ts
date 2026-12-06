// Acceptance check (protected after G3, P10/P16). Scenario: Clear is idempotent and audited
// Requested path: demo-app/test/acceptance/add-location-contact-details.9.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

async function setup() {
  const db = await openDb(); await migrate(db);
  const [P, P2, A, B, F, G, H] = [u(), u(), u(), u(), u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2), ($3, $4)', [P, 'P', P2, 'P2']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3), ($4, $5, $6)', [A, P, 'A', B, P2, 'B']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4), ($5, $2, $3, $6), ($7, $8, $9, $10)', [F, A, P, 'F', G, 'G', H, B, P2, 'H']);
  const srv = createServer({ db }); await new Promise<void>((r) => srv.listen(0, r));
  const port = (srv.address() as { port: number }).port;
  const call = async (method: string, path: string, tenant: string, body?: unknown) => {
    const r = await fetch(`http://localhost:${port}${path}`, { method, headers: { 'x-tenant-id': tenant, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text();
    return { status: r.status, text, json: text ? JSON.parse(text) : undefined };
  };
  const close = async () => { await new Promise((r) => srv.close(r)); await db.close(); };
  return { db, P, P2, A, B, F, G, H, call, close };
}

const SEVEN = ['address_city', 'address_country', 'address_line1', 'address_line2', 'address_postal_code', 'address_region', 'phone'];

test('clear twice: 204, null shape, 2 clear audit rows', async () => {
  const s = await setup();
  try {
    assert.equal((await s.call('PATCH', `/franchisees/${s.F}/contact`, s.A, { phone: '+15550100777', address: { line1: '1 Main', city: 'Plano', region: 'TX', postalCode: '75024', country: 'US' } })).status, 200);
    for (let i = 0; i < 2; i++) {
      const d = await s.call('DELETE', `/franchisees/${s.F}/contact`, s.A);
      assert.equal(d.status, 204);
      assert.equal(d.text, '');
    }
    const g = await s.call('GET', `/franchisees/${s.F}`, s.A);
    const a1 = await s.call('GET', `/franchisees/${s.G}`, s.A);
    assert.equal(g.json.contact.phone, null);
    assert.equal(g.json.contact.address, null);
    assert.deepEqual(Object.keys(g.json.contact).sort(), Object.keys(a1.json.contact).sort());
    assert.equal(a1.json.contact.phone, null);
    assert.equal(a1.json.contact.address, null);
    const { rows } = await s.db.query<{ changed_fields: string[] }>("select changed_fields from franchisee_contact_audit where franchisee_id = $1 and action = 'clear'", [s.F]);
    assert.equal(rows.length, 2);
    for (const r of rows) assert.deepEqual([...r.changed_fields].sort(), SEVEN);
  } finally { await s.close(); }
});

