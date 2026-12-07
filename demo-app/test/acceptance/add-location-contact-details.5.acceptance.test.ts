// Acceptance check (protected after G3, P10/P16). Scenario: Tree members read the empty contact shape
// Requested path: demo-app/test/acceptance/add-location-contact-details.5.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('location, franchisor and portfolio read an A1 franchisee with empty contact', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, E] = [u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P, 'f']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, A, P, 'Loc']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    for (const tenant of [E, A, P]) {
      const res = await fetch(`${base}/franchisees/${E}`, { headers: { 'x-tenant-id': tenant } });
      assert.equal(res.status, 200, tenant);
      assert.deepEqual(await res.json(), { id: E, name: 'Loc', franchisorId: A, portfolioId: P, contact: { phone: null, address: null, updatedAt: null } });
    }
  } finally {
    server.close();
    await db.close();
  }
});

