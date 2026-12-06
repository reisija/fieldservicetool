import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate, openDb, withTenant } from '../src/db.ts';

test('migrate is idempotent', async () => {
  const db = await openDb();
  const first = await migrate(db);
  assert.ok(first.includes('0001_app_role.sql'));
  assert.deepEqual(await migrate(db), []);
  const { rows } = await db.query('select count(*)::int as n from schema_migrations');
  assert.equal(rows[0].n, first.length);
});

async function setup() {
  const db = await openDb();
  await migrate(db);
  await db.exec(`create table scratch (id serial primary key, tenant_id text not null, v text);
    alter table scratch enable row level security; alter table scratch force row level security;
    create policy t on scratch using (tenant_id = current_setting('app.tenant_id', true)) with check (tenant_id = current_setting('app.tenant_id', true));
    grant select, insert, update, delete on scratch to app; grant usage, select on all sequences in schema public to app;`);
  return db;
}

test('withTenant isolates tenants', async () => {
  const db = await setup();
  await withTenant(db, { tenantId: 'a' }, (tx) => tx.query("insert into scratch (tenant_id, v) values ('a','A1')"));
  await withTenant(db, { tenantId: 'b' }, (tx) => tx.query("insert into scratch (tenant_id, v) values ('b','B1')"));
  const a = await withTenant(db, { tenantId: 'a' }, (tx) => tx.query<{ v: string }>('select v from scratch'));
  assert.deepEqual(a.rows.map((r) => r.v), ['A1']);
  const b = await withTenant(db, { tenantId: 'b' }, (tx) => tx.query<{ v: string }>('select v from scratch'));
  assert.deepEqual(b.rows.map((r) => r.v), ['B1']);
  await assert.rejects(withTenant(db, { tenantId: 'a' }, (tx) => tx.query("insert into scratch (tenant_id, v) values ('b','X')")));
});

test('withTenant always runs as the non-superuser app role (superuser bypasses RLS)', async () => {
  const db = await setup();
  const su = await db.query<{ n: number }>('select count(*)::int as n from scratch');
  assert.equal(typeof su.rows[0].n, 'number'); // superuser path sees all rows: never use it for tenant queries
  const who = await withTenant(db, { tenantId: 'a', role: 'admin' }, (tx) =>
    tx.query<{ u: string; t: string; r: string }>("select current_user as u, current_setting('app.tenant_id') as t, current_setting('app.role') as r"));
  assert.deepEqual(who.rows[0], { u: 'app', t: 'a', r: 'admin' });
  const sup = await withTenant(db, { tenantId: 'a' }, (tx) => tx.query<{ s: string }>("select current_setting('is_superuser') as s"));
  assert.equal(sup.rows[0].s, 'off');
});
