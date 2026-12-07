// Acceptance check (protected after G3, P10/P16). Scenario: List items carry no contact keys
// Requested path: demo-app/test/acceptance/add-locations-page.6.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('GET /franchisees list items have no phone or address keys', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, F] = [u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [F, P, 'F']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const h = { 'content-type': 'application/json', 'x-tenant-id': F };
  try {
    const c = await fetch(`${base}/franchisees`, { method: 'POST', headers: h, body: JSON.stringify({ franchisorId: F, name: 'L' }) });
    assert.equal(c.status, 201);
    const { id } = (await c.json()) as { id: string };
    const p = await fetch(`${base}/franchisees/${id}/contact`, { method: 'PATCH', headers: h, body: JSON.stringify({ phone: '+15555550123', address: { line1: '1 Demo St', line2: null, city: 'Demo', region: 'TX', postalCode: '75001', country: 'US' } }) });
    assert.equal(p.status, 200);
    await p.text();
    const list = (await (await fetch(`${base}/franchisees`, { headers: h })).json()) as Record<string, unknown>[];
    assert.equal(list.length, 1);
    for (const item of list) {
      for (const k of Object.keys(item)) assert.ok(k !== 'phone' && !k.startsWith('address'), k);
    }
  } finally {
    server.close();
    await db.close();
  }
});

