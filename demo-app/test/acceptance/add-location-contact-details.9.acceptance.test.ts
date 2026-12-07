// Acceptance check (protected after G3, P10/P16). Scenario: Last write wins between location and franchisor
// Requested path: demo-app/test/acceptance/add-location-contact-details.9.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('sequential PATCHes by location then franchisor keep the later value and two audit rows', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, E] = [u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P, 'f']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, A, P, 'e']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const patch = (tenant: string, phone: string) => fetch(`${base}/franchisees/${E}/contact`, { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-tenant-id': tenant }, body: JSON.stringify({ phone }) });
  try {
    assert.equal((await patch(E, '+15550100001')).status, 200);
    assert.equal((await patch(A, '+15550100002')).status, 200);
    const g = await fetch(`${base}/franchisees/${E}`, { headers: { 'x-tenant-id': E } });
    assert.equal(((await g.json()) as { contact: { phone: string } }).contact.phone, '+15550100002');
    const rows = (await db.query<{ actor_tenant_id: string; changed_fields: string[]; action: string }>('select actor_tenant_id, changed_fields, action from franchisee_contact_audit')).rows;
    assert.equal(rows.length, 2);
    assert.deepEqual(new Set(rows.map((r) => r.actor_tenant_id)), new Set([E, A]));
    for (const r of rows) {
      assert.deepEqual(r.changed_fields, ['phone']);
      assert.equal(r.action, 'set');
    }
  } finally {
    server.close();
    await db.close();
  }
});

