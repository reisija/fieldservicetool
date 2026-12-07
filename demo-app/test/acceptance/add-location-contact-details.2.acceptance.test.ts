// Acceptance check (protected after G3, P10/P16). Scenario: Up, down, up on 1,000 A1 rows
// Requested path: demo-app/test/acceptance/add-location-contact-details.2.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { copyFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate, migrateDown, openDb } from '../../src/db.ts';
import { tenancyCheck } from '../../scripts/tenancy.ts';

const MIG = join(import.meta.dirname, '../../migrations');

test('0003 up -> down -> up keeps A1 data and restores the 0002 shape', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'a9-'));
  for (const f of ['0001_app_role.sql', '0002_tenancy.sql']) copyFileSync(join(MIG, f), join(dir, f));
  const db = await openDb();
  try {
    await migrate(db, dir);
    const [P, F] = [u(), u()];
    await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
    await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [F, P, 'F']);
    await db.query("insert into franchisees (franchisor_id, portfolio_id, name) select $1, $2, 'e' || g from generate_series(1, 1000) g", [F, P]);
    const snap = async () => (await db.query('select id, name, franchisor_id, portfolio_id from franchisees order by id')).rows;
    const cols = async () => (await db.query<{ c: string }>("select column_name as c from information_schema.columns where table_name = 'franchisees' order by column_name")).rows.map((r) => r.c);
    const pols = async () => (await db.query("select policyname, cmd, qual, with_check from pg_policies where tablename = 'franchisees' order by policyname")).rows;
    const grants = async () => (await db.query<{ n: number }>("select count(*)::int as n from information_schema.column_privileges where table_name = 'franchisees' and grantee = 'app' and privilege_type = 'UPDATE'")).rows[0].n;
    const nonNull = async () => (await db.query<{ n: number }>('select count(*)::int as n from franchisees where phone is not null or address_line1 is not null or address_line2 is not null or address_city is not null or address_region is not null or address_postal_code is not null or address_country is not null or contact_updated_at is not null')).rows[0].n;
    const reg = async (n: string) => (await db.query<{ r: string | null }>('select to_regclass($1)::text as r', [n])).rows[0].r;
    const before = { s: await snap(), c: await cols(), p: await pols(), g: await grants() };
    assert.ok((await migrate(db)).includes("0003_franchisee_contact.sql"));
    assert.deepEqual(await snap(), before.s);
    assert.equal(await nonNull(), 0);
    assert.deepEqual(await tenancyCheck(db), []);
    await migrateDown(db, '0003_franchisee_contact');
    assert.deepEqual(await cols(), before.c);
    assert.deepEqual(await pols(), before.p);
    assert.equal(await grants(), before.g);
    assert.deepEqual(await snap(), before.s);
    assert.equal(await reg('public.franchisee_contact_audit'), null);
    assert.equal(await reg('public.franchisees_franchisor_id_idx'), null);
    const names = (await db.query<{ name: string }>('select name from schema_migrations')).rows.map((r) => r.name);
    assert.ok(!names.includes('0003_franchisee_contact.sql'));
    assert.ok(!names.some((n) => n.endsWith('.down.sql')));
    assert.deepEqual(await tenancyCheck(db), []);
    assert.deepEqual(await migrate(db), ['0003_franchisee_contact.sql']);
    assert.deepEqual(await snap(), before.s);
    assert.equal(await nonNull(), 0);
    assert.deepEqual(await tenancyCheck(db), []);
  } finally {
    await db.close();
  }
});

