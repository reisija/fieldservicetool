// Acceptance check (protected after G3, P10/P16). Scenario: Events are emitted after commit without values
// Requested path: demo-app/test/acceptance/add-location-contact-details.14.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';
import { onEvent } from '../../src/events.ts';

async function setup() {
  const db = await openDb(); await migrate(db);
  const [P, P2, A, B, F, G, H] = [u(), u(), u(), u(), u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2), ($3, $4)', [P, 'P', P2, 'P2']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3), ($4, $5, $6)', [A, P, 'A', B, P2, 'B']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4), ($5, $2, $3, $6), ($7, $8, $9, $10)', [F, A, P, 'F', G, 'G', H, B, P2, 'H']);
  const srv = createServer({ db }); await new Promise<void>((r) => srv.listen(0, r));
  const port = (srv.address() as { port: number }).port;
  const call = async (method: string, path: string, tenant: string, body?: unknown) => {
    const r = await fetch(`http://localhost:${port}${path}`, { method, headers: { 'x-tenant-id': tenant, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text();
    return { status: r.status, text, json: text ? JSON.parse(text) : undefined };
  };
  const close = async () => { await new Promise((r) => srv.close(r)); await db.close(); };
  return { db, P, P2, A, B, F, G, H, call, close };
}

const BASE = ['actor_role', 'event', 'event_id', 'franchisee_id', 'franchisor_id', 'occurred_at', 'schema_version'];

test('events after commit only, no contact values', async () => {
  const s = await setup();
  const seen: Record<string, unknown>[] = [];
  const off = onEvent((e: Record<string, unknown>) => { seen.push(e); });
  try {
    const good = { phone: '+15550100777', address: { line1: 'ZZTEST STREET', city: 'Plano', region: 'TX', postalCode: '75024', country: 'US' } };
    assert.equal((await s.call('PATCH', `/franchisees/${s.F}/contact`, s.A, { phone: 'bad' })).status, 400);
    assert.equal((await s.call('PATCH', `/franchisees/${s.H}/contact`, s.A, good)).status, 404);
    assert.equal((await s.call('DELETE', `/franchisees/${s.H}/contact`, s.A)).status, 404);
    assert.equal(seen.length, 0);
    assert.equal((await s.call('PATCH', `/franchisees/${s.F}/contact`, s.A, good)).status, 200);
    assert.equal((await s.call('DELETE', `/franchisees/${s.F}/contact`, s.A)).status, 204);
  } finally { off(); await s.close(); }
  assert.equal(seen.length, 2);
  const [up, cl] = seen;
  assert.equal(up.event, 'franchisee.contact_updated');
  assert.deepEqual(Object.keys(up).sort(), [...BASE, 'fields_changed', 'has_full_address', 'has_phone'].sort());
  assert.equal(up.has_phone, true);
  assert.equal(up.has_full_address, true);
  assert.equal(cl.event, 'franchisee.contact_cleared');
  assert.deepEqual(Object.keys(cl).sort(), [...BASE, 'fields_cleared'].sort());
  for (const e of seen) {
    assert.equal(e.actor_role, 'franchisor');
    assert.equal(e.schema_version, 1);
    assert.equal(e.franchisee_id, s.F);
    assert.equal(e.franchisor_id, s.A);
    const j = JSON.stringify(e);
    for (const v of ['5550100777', 'ZZTEST STREET', 'Plano', '75024']) assert.ok(!j.includes(v));
  }
});

