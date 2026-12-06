// Acceptance check (protected after G3, P10/P16). Scenario: Unknown tenant is indistinguishable from an empty tenant
// Requested path: demo-app/test/acceptance/tenancy-unknown-tenant.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('unknown tenant and empty franchisor get byte-identical 200 []', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, A, E] = [u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P1, 'P1']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3), ($4, $2, $5)', [A, P1, 'A', E, 'E']);
  await db.query('insert into franchisees (franchisor_id, portfolio_id, name) values ($1, $2, $3)', [A, P1, 'A1']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const { port } = server.address() as AddressInfo;
  const get = async (path: string, tenant: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { headers: { 'x-tenant-id': tenant } });
    return { status: res.status, text: await res.text() };
  };
  try {
    const unknown = u();
    for (const r of [await get('/franchisees', unknown), await get('/franchisors', unknown), await get('/franchisees', E)]) {
      assert.deepEqual(r, { status: 200, text: '[]' });
    }
  } finally {
    server.close();
    await db.close();
  }
});

