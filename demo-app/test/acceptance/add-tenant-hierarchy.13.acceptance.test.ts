// Acceptance check (protected after G3, P10/P16). Scenario: Policy denial and invisible parent give identical responses
// Requested path: demo-app/test/acceptance/tenancy-deny-identical.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('42501 path and 0-row path are byte-identical 404s', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, A] = [u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P1, 'P1']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P1, 'A']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = async (tenant: string, franchisorId: string) => {
    const res = await fetch(`${base}/franchisees`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-tenant-id': tenant },
      body: JSON.stringify({ name: 'x', franchisorId }),
    });
    return { status: res.status, text: await res.text() };
  };
  const count = async () => (await db.query<{ n: number }>('select count(*)::int as n from franchisees')).rows[0].n;
  try {
    const before = await count();
    const policy = await post(P1, A);
    const invisible = await post(A, u());
    assert.deepEqual(policy, { status: 404, text: '{"error":"not_found"}' });
    assert.deepEqual(invisible, policy);
    assert.equal(await count(), before);
  } finally {
    server.close();
    await db.close();
  }
});

