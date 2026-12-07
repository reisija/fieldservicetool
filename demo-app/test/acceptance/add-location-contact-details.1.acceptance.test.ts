// Acceptance check (protected after G3, P10/P16). Scenario: Migration adds tagged nullable columns and keeps A1 rows valid
// Requested path: demo-app/test/acceptance/add-location-contact-details.1.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { migrate, openDb } from '../../src/db.ts';
import { tenancyCheck } from '../../scripts/tenancy.ts';

const PII = ['phone', 'address_line1', 'address_line2', 'address_city', 'address_region', 'address_postal_code', 'address_country'];

test('0003 adds 8 tagged nullable columns; A1 rows read null; tenancy check passes', async () => {
  const sql = readFileSync(join(import.meta.dirname, '../../migrations/0003_franchisee_contact.sql'), 'utf8');
  const lines = sql.split('\n').filter((l) => /add column/i.test(l));
  const names = lines.map((l) => (l.match(/add column (?:if not exists )?(\w+)/i) ?? [])[1]);
  assert.deepEqual(new Set(names), new Set([...PII, 'contact_updated_at']));
  for (let i = 0; i < lines.length; i++) assert.ok(lines[i].includes(names[i] === 'contact_updated_at' ? '-- class: internal' : '-- class: pii'), lines[i]);
  const db = await openDb();
  try {
    await migrate(db);
    const [P, F, E] = [u(), u(), u()];
    await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
    await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [F, P, 'F']);
    await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, F, P, 'E']);
    const row = (await db.query<Record<string, unknown>>(`select ${[...PII, 'contact_updated_at'].join(', ')} from franchisees where id = $1`, [E])).rows[0];
    for (const v of Object.values(row)) assert.equal(v, null);
    const cols = (await db.query<{ column_name: string; is_nullable: string; column_default: string | null }>("select column_name, is_nullable, column_default from information_schema.columns where table_name = 'franchisees'")).rows;
    for (const n of [...PII, 'contact_updated_at']) {
      const c = cols.find((x) => x.column_name === n);
      assert.ok(c, n);
      assert.equal(c.is_nullable, 'YES');
      assert.equal(c.column_default, null);
    }
    assert.deepEqual(await tenancyCheck(db), []);
  } finally {
    await db.close();
  }
});

