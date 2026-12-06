// Acceptance check (protected after G3, P10/P16). Scenario: Uppercase tenant id behaves like lowercase
// Requested path: demo-app/test/acceptance/tenancy-uppercase-header.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('uppercase x-tenant-id returns the same ids as lowercase', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, A, B, A1, A2, B1] = [u(), u(), u(), u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P1, 'P1']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3), ($4, $2, $5)', [A, P1, 'A', B, 'B']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4), ($5, $2, $3, $6), ($7, $8, $3, $9)',
    [A1, A, P1, 'A1', A2, 'A2', B1, B, 'B1']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const { port } = server.address() as AddressInfo;
  const get = async (tenant: string) => {
    const res = await fetch(`http://127.0.0.1:${port}/franchisees`, { headers: { 'x-tenant-id': tenant } });
    assert.equal(res.status, 200);
    return new Set(((await res.json()) as Array<{ id: string }>).map((r) => r.id));
  };
  try {
    const lower = await get(A);
    assert.deepEqual(lower, new Set([A1, A2]));
    assert.deepEqual(await get(A.toUpperCase()), lower);
  } finally {
    server.close();
    await db.close();
  }
});

