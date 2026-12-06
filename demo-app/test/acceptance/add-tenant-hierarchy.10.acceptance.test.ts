// Acceptance check (protected after G3, P10/P16). Scenario: Spoofed role header is ignored
// Requested path: demo-app/test/acceptance/tenancy-spoofed-role.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('x-role header changes neither reads nor writes', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, A, A1, A2] = [u(), u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P1, 'P1']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P1, 'A']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4), ($5, $2, $3, $6)', [A1, A, P1, 'A1', A2, 'A2']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const count = async () => (await db.query<{ n: number }>('select count(*)::int as n from franchisees')).rows[0].n;
  try {
    for (const extra of [{}, { 'x-role': 'portfolio' }]) {
      const g = await fetch(`${base}/franchisees`, { headers: { 'x-tenant-id': A1, ...extra } });
      assert.equal(g.status, 200);
      assert.deepEqual(((await g.json()) as Array<{ id: string }>).map((r) => r.id), [A1]);
      const before = await count();
      const p = await fetch(`${base}/franchisees`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-tenant-id': A1, ...extra },
        body: JSON.stringify({ name: 'x', franchisorId: A }),
      });
      assert.equal(p.status, 404);
      assert.equal(await p.text(), '{"error":"not_found"}');
      assert.equal(await count(), before);
    }
  } finally {
    server.close();
    await db.close();
  }
});

