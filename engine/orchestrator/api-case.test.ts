// Unit tests for the spec-time `api-case` check (company-os/domain/api-conventions.md `api.case`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { apiCaseGaps, scanSpecText, scanTestCode } from './api-case.ts';
import { FACTORY_HOME } from './stages.ts';

const keys = (hits: { key: string }[]) => [...new Set(hits.map((h) => h.key))].sort();

test('api-case: flags snake_case response/request keys (true positives)', () => {
  const code = [
    "const r = await call('GET', '/franchisees', A);",
    "for (const item of r.json as Record<string, unknown>[]) assert.deepEqual(Object.keys(item).sort(), ['franchisor_id', 'id', 'name', 'portfolio_id']);",
    "assert.deepEqual(g.json.contact.address, { line1: '1 Main St', postal_code: 'K1A 0B6', country: 'CA' });",
    'assert.ok(g.json.contact.updated_at);',
    "const pf = await fx.get('/franchisors', P1);",
    'for (const r of pf) assert.equal(r.portfolio_id, P1);',
    "await call('POST', '/franchisees', A, { name: 'x', 'franchisor_id': A });",
  ].join('\n');
  assert.deepEqual(keys(scanTestCode(code, 'test 1')), ['franchisor_id', 'portfolio_id', 'postal_code', 'updated_at']);
});

test('api-case: ignores SQL, information_schema, DB rows, index names and error-code values (false positives)', () => {
  const code = [
    '// a comment about r.franchisor_id',
    "await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, A, P, 'e']);",
    "const cols = (await db.query<{ column_name: string }>(\"select column_name from information_schema.columns where table_name = 'franchisees'\")).rows;",
    'assert.deepEqual(cols.map((c) => c.column_name), ["address_line1"]);',
    "const row = (await db.query<{ phone: string; contact_updated_at: unknown }>('select phone, contact_updated_at from franchisees where id = $1', [E])).rows[0];",
    "assert.deepEqual(row, { phone: '+15550100123', contact_updated_at: null });",
    'const rows = (await tx.query(sql)).rows;',
    'for (const r of rows) {',
    '  assert.equal(r.actor_tenant_id, A);',
    '}',
    "assert.equal(await reg('public.franchisees_franchisor_id_idx'), null);",
    "assert.deepEqual(JSON.parse(res.text), { error: 'tenant_required' });",
    "assert.ok(['not_found', 'invalid_body'].includes(body.error));",
    "const DOWN = new URL('../../migrations/0003_franchisee_contact.down.sql', import.meta.url);",
    'const all = [...address_fields];',
  ].join('\n');
  assert.deepEqual(scanTestCode(code, 'test 2'), []);
});

test('api-case: analytics event payloads are snake_case by design (A9 BASE_KEYS + onEvent)', () => {
  const code = [
    "import { onEvent } from '../../src/events.ts';",
    "const BASE_KEYS = ['actor_role', 'event', 'event_id', 'franchisee_id', 'franchisor_id', 'has_phone', 'occurred_at', 'schema_version'];",
    'const seen: Array<Record<string, unknown>> = [];',
    'const off = onEvent((e) => { seen.push(e); });',
    'const [up, cl] = seen;',
    "assert.deepEqual(Object.keys(up).sort(), [...BASE_KEYS, 'fields_changed'].sort());",
    'assert.equal(up.has_phone, true);',
    "assert.deepEqual(Object.keys(cl).sort(), [...BASE_KEYS, 'fields_cleared'].sort());",
    'for (const e of seen) {',
    '  assert.equal(e.franchisee_id, F);',
    '  assert.equal(e.schema_version, 1);',
    '}',
  ].join('\n');
  assert.deepEqual(scanTestCode(code, 'test 15'), []);
});

test('api-case: spec prose key lists, with SQL/event/column lines ignored', () => {
  const delta = [
    '- **THEN** every list item has exactly the keys {id, name, franchisor_id, portfolio_id}',
    '- **THEN** the body is `{"contact": {"postal_code": "K1A"}}`',
    '- **THEN** the response is 404 `{"error":"not_found"}` and the body `{name:\'x\', franchisorId:A}` is rejected',
    '- **THEN** the table franchisees has columns {address_line1, address_postal_code}',
    '- **THEN** one event {event_id, occurred_at} is emitted',
  ].join('\n');
  assert.deepEqual(keys(scanSpecText(delta, 'spec x')), ['franchisor_id', 'portfolio_id', 'postal_code']);
});

test('api-case: gap text names the key, the test number and the conventions file', () => {
  const { gaps } = apiCaseGaps({
    acceptanceChecks: [{ testCode: "assert.ok(true);" }, { testCode: 'assert.equal(body.franchisor_id, A);\nassert.equal(body.franchisor_id, B);' }],
    specs: [{ capability: 'contact', delta: 'keys {postal_code}' }],
  });
  assert.deepEqual(gaps, [
    "api.case: snake_case JSON key 'franchisor_id' in test 2 (line 1); use camelCase (company-os/domain/api-conventions.md)",
    "api.case: snake_case JSON key 'postal_code' in spec contact (line 1); use camelCase (company-os/domain/api-conventions.md)",
  ]);
});

test('api-case: no hits on the frozen demo-app acceptance tests on main (read only)', () => {
  const dir = join(FACTORY_HOME, 'demo-app', 'test', 'acceptance');
  if (!existsSync(dir)) return;
  const hits = readdirSync(dir).filter((f) => f.endsWith('.test.ts'))
    .flatMap((f) => scanTestCode(readFileSync(join(dir, f), 'utf8'), f));
  assert.deepEqual(hits, []);
});
