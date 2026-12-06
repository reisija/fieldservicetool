// Acceptance check (protected after G3, P10/P16). Scenario: List response is unchanged
// Requested path: demo-app/test/acceptance/add-location-contact-details.10.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

async function setup() {
  const db = await openDb(); await migrate(db);
  const [P, P2, A, B, F, G, H] = [u(), u(), u(), u(), u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2), ($3, $4)', [P, 'P', P2, 'P2']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3), ($4, $5, $6)', [A, P, 'A', B, P2, 'B']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4), ($5, $2, $3, $6), ($7, $8, $9, $10)', [F, A, P, 'F', G, 'G', H, B, P2, 'H']);
  const srv = createServer({ db }); await new Promise<void>((r) => srv.listen(0, r));
  const port = (srv.address() as { port: number }).port;
  const call = async (method: string, path: string, tenant: string, body?: unknown) => {
    const r = await fetch(`http://localhost:${port}${path}`, { method, headers: { 'x-tenant-id': tenant, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text();
    return { status: r.status, text, json: text ? JSON.parse(text) : undefined };
  };
  const close = async () => { await new Promise((r) => srv.close(r)); await db.close(); };
  return { db, P, P2, A, B, F, G, H, call, close };
}

test('GET /franchisees items keep the A1 key set', async () => {
  const s = await setup();
  try {
    await s.db.query("update franchisees set phone = '+15550100777' where id = $1", [s.F]);
    for (const t of [s.A, s.P, s.F, s.G]) {
      const r = await s.call('GET', '/franchisees', t);
      assert.equal(r.status, 200);
      assert.ok(!r.text.includes('5550100777'));
      for (const item of r.json as Record<string, unknown>[]) assert.deepEqual(Object.keys(item).sort(), ['franchisor_id', 'id', 'name', 'portfolio_id']);
    }
  } finally { await s.close(); }
});

