// Acceptance check (protected after G3, P10/P16). Scenario: List response is unchanged
// Requested path: demo-app/test/acceptance/add-location-contact-details.7.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

const FULL = { phone: '+15550100777', address: { line1: 'ZZTEST STREET 1', line2: null, city: 'Plano', region: 'TX', postalCode: '75024', country: 'US' } };

test('GET /franchisees items keep the A1 key set and carry no contact value', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, E] = [u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P, 'f']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, A, P, 'e']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const p = await fetch(`${base}/franchisees/${E}/contact`, { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-tenant-id': E }, body: JSON.stringify(FULL) });
    assert.equal(p.status, 200);
    for (const tenant of [P, A, E]) {
      const res = await fetch(`${base}/franchisees`, { headers: { 'x-tenant-id': tenant } });
      assert.equal(res.status, 200);
      const text = await res.text();
      for (const s of ['5550100777', 'ZZTEST', '75024', 'Plano']) assert.ok(!text.includes(s), `${s} as ${tenant}`);
      const items = JSON.parse(text) as Array<Record<string, unknown>>;
      assert.equal(items.length, 1);
      for (const it of items) assert.deepEqual(Object.keys(it).sort(), ['franchisorId', 'id', 'name', 'portfolioId']);
    }
  } finally {
    server.close();
    await db.close();
  }
});

