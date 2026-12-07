// Acceptance check (protected after G3, P10/P16). Scenario: Leak matrix returns 404 for out-of-tree actors
// Requested path: demo-app/test/acceptance/add-location-contact-details.6.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

const FULL = { phone: '+15550100777', address: { line1: 'ZZTEST STREET 1', line2: 'Suite 9', city: 'Plano', region: 'TX', postalCode: '75024', country: 'US' } };

test('out-of-tree actors get the notFound body on GET, PATCH and DELETE; portfolio cannot write', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, P2, A, B, C, A1, A2, C1] = Array.from({ length: 8 }, () => u());
  await db.query('insert into portfolios (id, name) values ($1, $2), ($3, $4)', [P1, 'P1', P2, 'P2']);
  for (const [f, p] of [[A, P1], [B, P1], [C, P2]]) await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [f, p, 'f']);
  for (const [e, f, p] of [[A1, A, P1], [A2, A, P1], [C1, C, P2]]) await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [e, f, p, 'e']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, tenant: string, body?: unknown) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-tenant-id': tenant }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, text: await res.text() };
  };
  const state = async () => (await db.query('select phone, address_line1, address_line2, address_city, address_region, address_postal_code, address_country, contact_updated_at from franchisees where id = $1', [A1])).rows;
  const audits = async () => (await db.query<{ n: number }>('select count(*)::int as n from franchisee_contact_audit')).rows[0].n;
  try {
    assert.equal((await call('PATCH', `/franchisees/${A1}/contact`, A1, FULL)).status, 200);
    const nf = await call('GET', `/franchisees/${u()}`, A1);
    assert.equal(nf.status, 404);
    const before = await state();
    const auditBefore = await audits();
    const expect404 = async (method: string, path: string, tenant: string, body?: unknown) => {
      const r = await call(method, path, tenant, body);
      assert.equal(r.status, 404, `${method} ${path} as ${tenant}`);
      assert.equal(r.text, nf.text, `${method} ${path} as ${tenant}`);
    };
    for (const actor of [A2, B, C, C1, P2]) {
      await expect404('GET', `/franchisees/${A1}`, actor);
      await expect404('PATCH', `/franchisees/${A1}/contact`, actor, { phone: '+15550100999' });
      await expect404('PATCH', `/franchisees/${A1}/contact`, actor, { phone: 'bad' });
      await expect404('DELETE', `/franchisees/${A1}/contact`, actor);
    }
    await expect404('PATCH', `/franchisees/${A1}/contact`, P1, { phone: '+15550100999' });
    await expect404('DELETE', `/franchisees/${A1}/contact`, P1);
    await expect404('GET', '/franchisees/not-a-uuid', A1);
    await expect404('PATCH', `/franchisees/${u()}/contact`, A1, { phone: '+15550100999' });
    assert.equal((await call('GET', `/franchisees/${A1}`, P1)).status, 200);
    assert.deepEqual(await state(), before);
    assert.equal(await audits(), auditBefore);
  } finally {
    server.close();
    await db.close();
  }
});

