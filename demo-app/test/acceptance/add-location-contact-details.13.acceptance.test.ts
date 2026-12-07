// Acceptance check (protected after G3, P10/P16). Scenario: Audit rows are tenant-scoped and append-only
// Requested path: demo-app/test/acceptance/add-location-contact-details.13.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb, withTenant } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('audit table is visible only in the tree and rejects forged inserts, updates and deletes', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, P2, A, B, C, A1, A2] = Array.from({ length: 7 }, () => u());
  await db.query('insert into portfolios (id, name) values ($1, $2), ($3, $4)', [P1, 'P1', P2, 'P2']);
  for (const [f, p] of [[A, P1], [B, P1], [C, P2]]) await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [f, p, 'f']);
  for (const e of [A1, A2]) await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [e, A, P1, 'e']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const res = await fetch(`${base}/franchisees/${A1}/contact`, { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-tenant-id': A1 }, body: JSON.stringify({ phone: '+15550100777' }) });
    assert.equal(res.status, 200);
    const seen = (t: string) => withTenant(db, { tenantId: t }, async (tx) => (await tx.query('select id from franchisee_contact_audit')).rows.length);
    for (const t of [A1, A, P1]) assert.equal(await seen(t), 1, t);
    for (const t of [A2, B, C, P2]) assert.equal(await seen(t), 0, t);
    const denied = (e: { code?: string }) => e.code === '42501';
    const ins = (tenant: string, fr: string, pf: string, actor: string) =>
      withTenant(db, { tenantId: tenant }, (tx) => tx.query("insert into franchisee_contact_audit (franchisee_id, franchisor_id, portfolio_id, actor_tenant_id, action, changed_fields) values ($1, $2, $3, $4, 'set', '{phone}')", [A1, fr, pf, actor]));
    await assert.rejects(ins(C, A, P1, C), denied);
    await assert.rejects(ins(A1, A, P1, A), denied);
    await assert.rejects(ins(A1, B, P1, A1), denied);
    await assert.rejects(ins(A1, A, P2, A1), denied);
    for (const sql of ["update franchisee_contact_audit set action = 'clear'", 'delete from franchisee_contact_audit']) {
      await assert.rejects(withTenant(db, { tenantId: A1 }, (tx) => tx.query(sql)), denied, sql);
    }
    assert.equal((await db.query<{ n: number }>('select count(*)::int as n from franchisee_contact_audit')).rows[0].n, 1);
  } finally {
    server.close();
    await db.close();
  }
});

