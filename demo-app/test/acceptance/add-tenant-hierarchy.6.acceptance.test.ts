// Acceptance check (protected after G3, P10/P16). Scenario: Seeded portfolio can create a franchisor
// Requested path: demo-app/test/acceptance/tenancy-seed.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';
import { seed } from '../../scripts/seed.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

test('migrations seed nothing; seed(db) creates a portfolio that can create a franchisor', async () => {
  const db = await openDb();
  await migrate(db);
  const count = async () => (await db.query<{ n: number }>('select count(*)::int as n from portfolios')).rows[0].n;
  assert.equal(await count(), 0);
  const { portfolioId } = await seed(db);
  assert.match(portfolioId, UUID);
  assert.equal(await count(), 1);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const { port } = server.address() as AddressInfo;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/franchisors`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-tenant-id': portfolioId },
      body: JSON.stringify({ name: 'Brand', portfolioId }),
    });
    assert.equal(res.status, 201);
    assert.equal((await res.json()).portfolioId, portfolioId);
  } finally {
    server.close();
    await db.close();
  }
});

