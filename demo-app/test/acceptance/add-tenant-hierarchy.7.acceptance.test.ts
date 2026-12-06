// Acceptance check (protected after G3, P10/P16). Scenario: Each tier reads exactly its subtree
// Requested path: demo-app/test/acceptance/tenancy-read-scope.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

async function fixture() {
  const db = await openDb();
  await migrate(db);
  const [P1, P2, A, B, C, D] = [u(), u(), u(), u(), u(), u()];
  const parent: Record<string, string> = { [A]: P1, [B]: P1, [C]: P2, [D]: P2 };
  const kids: Record<string, string[]> = {};
  await db.query('insert into portfolios (id, name) values ($1, $2), ($3, $4)', [P1, 'P1', P2, 'P2']);
  for (const f of [A, B, C, D]) {
    await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [f, parent[f], 'f']);
    kids[f] = [u(), u()];
    for (const k of kids[f]) await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [k, f, parent[f], 'e']);
  }
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string, tenant: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { headers: { 'x-tenant-id': tenant } });
    assert.equal(res.status, 200, `${path} as ${tenant}`);
    return (await res.json()) as Array<Record<string, string>>;
  };
  return { db, get, parent, kids, P1, P2, A, B, C, D, close: async () => { server.close(); await db.close(); } };
}
const ids = (rows: Array<{ id: string }>) => new Set(rows.map((r) => r.id));

test('portfolio, franchisor and franchisee callers read exactly their subtree', async () => {
  const fx = await fixture();
  const { A, B, P1, kids } = fx;
  const A1 = kids[A][0];
  try {
    const pf = await fx.get('/franchisors', P1);
    assert.deepEqual(ids(pf), new Set([A, B]));
    for (const r of pf) assert.equal(r.portfolioId, P1);
    const pe = await fx.get('/franchisees', P1);
    assert.deepEqual(ids(pe), new Set([...kids[A], ...kids[B]]));
    for (const r of pe) {
      assert.equal(r.portfolioId, P1);
      assert.ok(kids[r.franchisorId].includes(r.id));
    }
    assert.deepEqual(ids(await fx.get('/franchisors', A)), new Set([A]));
    assert.deepEqual(ids(await fx.get('/franchisees', A)), new Set(kids[A]));
    assert.deepEqual(await fx.get('/franchisors', A1), []);
    const self = await fx.get('/franchisees', A1);
    assert.deepEqual(ids(self), new Set([A1]));
    assert.equal(self[0].franchisorId, A);
    assert.equal(typeof self[0].name, 'string');
  } finally {
    await fx.close();
  }
});

