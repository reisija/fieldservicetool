// Acceptance check (protected after G3, P10/P16). Scenario: Audit table is tenant-isolated and append-only
// Requested path: demo-app/test/acceptance/add-location-contact-details.16.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb, withTenant } from '../../src/db.ts';

test('franchisee_contact_audit: forced RLS, policy, no delete for app', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, F] = [u(), u(), u()];
  try {
    const c = (await db.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>("select relrowsecurity, relforcerowsecurity from pg_class where relname = 'franchisee_contact_audit'")).rows[0];
    assert.equal(c.relrowsecurity, true);
    assert.equal(c.relforcerowsecurity, true);
    const n = (await db.query<{ n: number }>("select count(*)::int as n from pg_policies where tablename = 'franchisee_contact_audit'")).rows[0].n;
    assert.ok(n >= 1);
    await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
    await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P, 'A']);
    await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [F, A, P, 'F']);
    await assert.rejects(withTenant(db, { tenantId: F }, (tx) => tx.query('delete from franchisee_contact_audit')), (e: unknown) => (e as { code?: string }).code === '42501');
    await assert.rejects(withTenant(db, { tenantId: F }, (tx) => tx.query("update franchisee_contact_audit set action = 'set'")), (e: unknown) => (e as { code?: string }).code === '42501');
  } finally {
    await db.close();
  }
});

