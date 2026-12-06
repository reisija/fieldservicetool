// Acceptance check (protected after G3, P10/P16). Scenario: Bad body is rejected without touching the database
// Requested path: demo-app/test/acceptance/tenancy-body-validation.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import type { Db } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

const calls = { n: 0 };
const counting = (db: Db): Db => new Proxy(db, {
  get(t, k) {
    const v = Reflect.get(t, k, t);
    if (typeof v !== 'function') return v;
    return (...a: unknown[]) => {
      if (['query', 'exec', 'transaction', 'sql'].includes(String(k))) calls.n++;
      return v.apply(t, a);
    };
  },
});

test('malformed bodies return 400 invalid_body with 0 db calls', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, P2, A, C] = [u(), u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2), ($3, $4)', [P1, 'P1', P2, 'P2']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3), ($4, $5, $6)', [A, P1, 'A', C, P2, 'C']);
  const server = createServer({ db: counting(db) });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const NONE = Symbol('none');
  const post = async (path: string, tenant: string, body: unknown) => {
    const res = await fetch(base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-tenant-id': tenant },
      body: body === NONE ? undefined : JSON.stringify(body),
    });
    return { status: res.status, text: await res.text() };
  };
  const franchisees: unknown[] = [
    NONE, null, [], 'x', {}, { name: 5 }, { name: '' }, { name: 'x' }, { name: 'x', franchisorId: 'abc' },
    { name: 'x', franchisorId: A, portfolioId: P1 },
    { name: 'x', franchisorId: A, id: u() },
    { name: 'x', franchisorId: A, role: 'portfolio' },
    { name: 'x', franchisorId: A, extra: 1 },
    { name: 'x', franchisorId: C, portfolioId: P2 },
  ];
  const franchisors: unknown[] = [
    { name: 'x' }, { name: 'x', portfolioId: 'abc' }, { name: 'x', portfolioId: P1, franchisorId: A },
  ];
  try {
    calls.n = 0;
    for (const b of franchisees) {
      assert.deepEqual(await post('/franchisees', A, b), { status: 400, text: '{"error":"invalid_body"}' }, `franchisees ${String(JSON.stringify(b))}`);
    }
    for (const b of franchisors) {
      assert.deepEqual(await post('/franchisors', P1, b), { status: 400, text: '{"error":"invalid_body"}' }, `franchisors ${JSON.stringify(b)}`);
    }
    assert.equal(calls.n, 0);
  } finally {
    server.close();
    await db.close();
  }
});

