// Acceptance check (protected after G3, P10/P16). Scenario: Audit immutability and rollback guard
// Requested path: demo-app/test/acceptance/add-jobs-invoices-payments.8.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, migrateDown, openDb, withTenant } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('app cannot update or delete money_audit; down refuses with rows', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, F] = [u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [F, P, 'F']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = async (path: string, t: string, body: unknown) => (await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-tenant-id': t }, body: JSON.stringify(body) })).json() as Promise<{ id: string }>;
  try {
    const L = (await post('/franchisees', F, { name: 'L', franchisorId: F })).id;
    const job = await post('/jobs', L, {});
    await post(`/jobs/${job.id}/complete`, L, {});
    const audit = await db.query<{ n: number }>('select count(*)::int n from money_audit');
    assert.equal(audit.rows[0].n, 1);
    await assert.rejects(withTenant(db, { tenantId: L }, (tx) => tx.query("update money_audit set action = 'x'")));
    await assert.rejects(withTenant(db, { tenantId: L }, (tx) => tx.query('delete from money_audit')));
    await assert.rejects(migrateDown(db, '0004_invoicing'));
    const jobs = await db.query<{ n: number }>('select count(*)::int n from jobs');
    assert.equal(jobs.rows[0].n, 1);
    const still = await db.query<{ n: number }>('select count(*)::int n from money_audit');
    assert.equal(still.rows[0].n, 1);
    const rls = await db.query<{ n: number }>("select count(*)::int n from pg_class where relname in ('jobs','invoices','invoice_lines','payments','refunds','money_audit') and relrowsecurity and relforcerowsecurity");
    assert.equal(rls.rows[0].n, 6);
  } finally {
    server.close();
    await db.close();
  }
});

