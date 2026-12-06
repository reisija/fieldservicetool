// Acceptance check (protected after G3, P10/P16). Scenario: Bad tenant header is rejected without touching the database
// Requested path: demo-app/test/acceptance/tenancy-header-validation.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { request } from 'node:http';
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

// Raw node:http so empty and repeated header lines reach the server unchanged.
function raw(port: number, path: string, headers: Record<string, string | string[]>) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method: 'GET', headers }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('missing, empty, malformed and duplicated x-tenant-id return 400 with 0 db calls', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, P2] = [u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2), ($3, $4)', [P1, 'P1', P2, 'P2']);
  const server = createServer({ db: counting(db) });
  await new Promise<void>((r) => server.listen(0, r));
  const { port } = server.address() as AddressInfo;
  const required = '{"error":"tenant_required"}';
  const invalid = '{"error":"tenant_invalid"}';
  const cases: Array<[string, Record<string, string | string[]>, string]> = [
    ['missing', {}, required],
    ['empty', { 'x-tenant-id': '' }, required],
    ['abc', { 'x-tenant-id': 'abc' }, invalid],
    ['prefix', { 'x-tenant-id': `x${P1}` }, invalid],
    ['suffix', { 'x-tenant-id': `${P1}x` }, invalid],
    ['duplicate', { 'x-tenant-id': [P1, P2] }, invalid],
  ];
  try {
    calls.n = 0;
    for (const path of ['/franchisees', '/franchisors']) {
      for (const [label, headers, body] of cases) {
        assert.deepEqual(await raw(port, path, headers), { status: 400, body }, `${path} ${label}`);
      }
    }
    assert.equal(calls.n, 0);
  } finally {
    server.close();
    await db.close();
  }
});

