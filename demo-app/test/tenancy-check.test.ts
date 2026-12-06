import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate, openDb } from '../src/db.ts';
import { tenancyCheck } from '../scripts/tenancy.ts';

test('tenancy check passes on empty app and flags a table without RLS', async () => {
  const db = await openDb();
  await migrate(db);
  assert.deepEqual(await tenancyCheck(db), []);
  await db.exec('create table leaky (id int, tenant_id text)');
  const problems = await tenancyCheck(db);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^leaky: .*rls-disabled/);
  await db.exec(`alter table leaky enable row level security; alter table leaky force row level security;
    create policy p on leaky using (tenant_id = current_setting('app.tenant_id', true))`);
  assert.deepEqual(await tenancyCheck(db), []);
});

test('tenancy check: each of rls, force and policy is required; definer views are flagged', async () => {
  const db = await openDb();
  await migrate(db);
  await db.exec('create table t1 (tenant_id text); alter table t1 enable row level security;');
  assert.deepEqual(await tenancyCheck(db), ['t1: rls-not-forced, no-policy']);
  await db.exec(`alter table t1 force row level security; create policy p on t1 using (tenant_id = current_setting('app.tenant_id', true))`);
  assert.deepEqual(await tenancyCheck(db), []);
  await db.exec('create table t2 (tenant_id text); alter table t2 force row level security;');
  assert.deepEqual(await tenancyCheck(db), ['t2: rls-disabled, no-policy']);
  await db.exec('drop table t2; create view v1 as select * from t1');
  assert.deepEqual(await tenancyCheck(db), ['v1: view-not-security-invoker']);
  await db.exec('alter view v1 set (security_invoker = true)');
  assert.deepEqual(await tenancyCheck(db), []);
});
