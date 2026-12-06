// Acceptance check (protected after G3, P10/P16). Scenario: Up then down then up keeps A1 data
// Requested path: demo-app/test/acceptance/add-location-contact-details.2.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb } from '../../src/db.ts';

const DOWN = new URL('../../migrations/0003_franchisee_contact.down.sql', import.meta.url);

test('0003 up -> down -> up on 1000 A1 rows', async () => {
  const db = await openDb();
  try {
    await migrate(db);
    const names = (await db.query<{ name: string }>('select name from schema_migrations')).rows.map((r) => r.name);
    assert.ok(names.includes('0003_franchisee_contact.sql'));
    assert.ok(!names.some((n) => n.endsWith('.down.sql')));
    const [P, A] = [u(), u()];
    await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
    await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P, 'A']);
    await db.query("insert into franchisees (id, franchisor_id, portfolio_id, name) select gen_random_uuid(), $1, $2, 'f' || g from generate_series(1, 1000) g", [A, P]);
    const snap = async () => JSON.stringify((await db.query('select id, name, franchisor_id, portfolio_id from franchisees order by id')).rows);
    const before = await snap();
    await db.exec(readFileSync(DOWN, 'utf8'));
    await db.query("delete from schema_migrations where name = '0003_franchisee_contact.sql'");
    const cols = (await db.query<{ column_name: string }>("select column_name from information_schema.columns where table_name = 'franchisees' order by column_name")).rows.map((r) => r.column_name);
    assert.deepEqual(cols, ['created_at', 'franchisor_id', 'id', 'name', 'portfolio_id']);
    const pol = (await db.query("select 1 from pg_policies where tablename = 'franchisees' and policyname = 'franchisees_update'")).rows;
    assert.equal(pol.length, 0);
    assert.equal((await db.query<{ r: unknown }>("select to_regclass('franchisee_contact_audit') as r")).rows[0].r, null);
    assert.equal(await snap(), before);
    await migrate(db);
    assert.equal(await snap(), before);
    const nonNull = (await db.query<{ n: number }>('select count(*)::int as n from franchisees where phone is not null or address_line1 is not null or address_country is not null or contact_updated_at is not null')).rows[0].n;
    assert.equal(nonNull, 0);
  } finally {
    await db.close();
  }
});

