// Acceptance check (protected after G3, P10/P16). Scenario: Audit rows hold no values
// Requested path: demo-app/test/acceptance/add-location-contact-details.13.acceptance.test.ts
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

test('audit row stores field names only', async () => {
  const s = await setup();
  try {
    assert.equal((await s.call('PATCH', `/franchisees/${s.F}/contact`, s.F, { phone: '+15550100777', address: { line1: 'ZZTEST STREET', city: 'Plano', region: 'TX', postalCode: '75024', country: 'US' } })).status, 200);
    const { rows } = await s.db.query<{ j: string; action: string; changed_fields: string[]; franchisor_id: string; portfolio_id: string }>('select row_to_json(a)::text as j, action, changed_fields, franchisor_id, portfolio_id from franchisee_contact_audit a where franchisee_id = $1', [s.F]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].action, 'set');
    assert.equal(rows[0].franchisor_id, s.A);
    assert.equal(rows[0].portfolio_id, s.P);
    assert.ok(rows[0].changed_fields.includes('phone'));
    assert.ok(rows[0].changed_fields.includes('address_line1'));
    for (const v of ['5550100777', 'ZZTEST STREET', 'Plano', '75024']) assert.ok(!rows[0].j.includes(v));
  } finally { await s.close(); }
});

