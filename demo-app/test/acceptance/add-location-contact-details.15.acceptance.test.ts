// Acceptance check (protected after G3, P10/P16). Scenario: Events carry field names and booleans only
// Requested path: demo-app/test/acceptance/add-location-contact-details.15.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';
import { onEvent } from '../../src/events.ts';

const ALL = ['phone', 'address_line1', 'address_line2', 'address_city', 'address_region', 'address_postal_code', 'address_country'];
const BASE_KEYS = ['actor_role', 'event', 'event_id', 'franchisee_id', 'franchisor_id', 'has_full_address', 'has_phone', 'occurred_at', 'schema_version'];
const FULL = { phone: '+15550100777', address: { line1: 'ZZTEST STREET 1', line2: 'Suite 9', city: 'Plano', region: 'TX', postalCode: '75024', country: 'US' } };

test('contact events are emitted after commit with exact keys and no values', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, C, E] = [u(), u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $3, $4), ($2, $3, $4)', [A, C, P, 'f']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, A, P, 'e']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, tenant: string, body?: unknown) => (await fetch(`${base}/franchisees/${E}/contact`, { method, headers: { 'content-type': 'application/json', 'x-tenant-id': tenant }, body: body === undefined ? undefined : JSON.stringify(body) })).status;
  const events: Array<Record<string, unknown>> = [];
  const off = onEvent((e) => events.push(e));
  try {
    assert.equal(await call('PATCH', E, FULL), 200);
    assert.equal(await call('PATCH', A, { phone: null }), 200);
    assert.equal(await call('PATCH', E, { phone: 'bad' }), 400);
    assert.equal(await call('PATCH', C, { phone: '+15550100999' }), 404);
    assert.equal(await call('DELETE', C), 404);
    assert.equal(await call('PATCH', P, { phone: '+15550100999' }), 404);
    assert.equal(await call('DELETE', A), 204);
    assert.equal(await call('DELETE', A), 204);
    assert.equal(events.length, 4);
    const [e1, e2, e3, e4] = events;
    for (const e of [e1, e2]) assert.deepEqual(Object.keys(e).sort(), [...BASE_KEYS, 'fields_changed'].sort());
    for (const e of [e3, e4]) assert.deepEqual(Object.keys(e).sort(), [...BASE_KEYS, 'fields_cleared'].sort());
    for (const e of events) {
      assert.equal(e.franchisee_id, E);
      assert.equal(e.franchisor_id, A);
      assert.equal(e.schema_version, 1);
      assert.match(String(e.event_id), /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
      assert.ok(!Number.isNaN(Date.parse(String(e.occurred_at))));
    }
    assert.deepEqual([e1.event, e1.actor_role, e1.fields_changed, e1.has_phone, e1.has_full_address], ['franchisee.contact_updated', 'franchisee_owner', ALL, true, true]);
    assert.deepEqual([e2.event, e2.actor_role, e2.fields_changed, e2.has_phone, e2.has_full_address], ['franchisee.contact_updated', 'franchisor', ['phone'], false, true]);
    for (const e of [e3, e4]) assert.deepEqual([e.event, e.actor_role, e.fields_cleared, e.has_phone, e.has_full_address], ['franchisee.contact_cleared', 'franchisor', ALL, false, false]);
    const dump = JSON.stringify(events);
    for (const s of ['5550100777', 'ZZTEST', 'Suite 9', 'Plano', '75024', '"TX"', '"US"']) assert.ok(!dump.includes(s), s);
  } finally {
    off();
    server.close();
    await db.close();
  }
});

