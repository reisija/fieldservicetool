// Acceptance check (protected after G3, P10/P16). Scenario: Denied creates return 404 and write nothing
// Requested path: demo-app/test/acceptance/tenancy-deny-creates.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('every non-direct-parent create is 404 not_found with 0 rows written', async () => {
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
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const count = async (t: string) => (await db.query<{ n: number }>(`select count(*)::int as n from ${t}`)).rows[0].n;
  const A1 = kids[A][0];
  const unknown = u();
  const cells: Array<[string, string, string, Record<string, string>]> = [
    ['franchisors', P1, 'P1->P2', { portfolioId: P2 }],
    ['franchisors', A, 'A->P1', { portfolioId: P1 }],
    ['franchisors', A1, 'A1->P1', { portfolioId: P1 }],
    ['franchisors', unknown, 'unknown->P1', { portfolioId: P1 }],
    ['franchisors', P1, 'P1->random', { portfolioId: u() }],
    ['franchisees', A, 'A->B sibling', { franchisorId: B }],
    ['franchisees', A, 'A->C other portfolio', { franchisorId: C }],
    ['franchisees', A, 'A->random', { franchisorId: u() }],
    ['franchisees', P1, 'P1->A portfolio direct', { franchisorId: A }],
    ['franchisees', A1, 'A1->A franchisee', { franchisorId: A }],
    ['franchisees', unknown, 'unknown->A', { franchisorId: A }],
  ];
  try {
    for (const [table, tenant, label, parentKey] of cells) {
      const before = await count(table);
      const res = await fetch(`${base}/${table}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-tenant-id': tenant },
        body: JSON.stringify({ name: 'x', ...parentKey }),
      });
      assert.equal(res.status, 404, label);
      assert.equal(await res.text(), '{"error":"not_found"}', label);
      assert.equal(await count(table), before, `${label}: row written`);
    }
  } finally {
    server.close();
    await db.close();
  }
});

