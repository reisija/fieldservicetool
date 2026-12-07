// Acceptance check (protected after G3, P10/P16). Scenario: Audit failure rolls back the write
// Requested path: demo-app/test/acceptance/add-location-contact-details.12.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';
import { onEvent } from '../../src/events.ts';

test('a failed audit insert leaves contact data unchanged and emits nothing', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, E] = [u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P, 'f']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, A, P, 'e']);
  await db.query("update franchisees set phone = '+15550100123' where id = $1", [E]);
  await db.exec('revoke insert on franchisee_contact_audit from app');
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const events: unknown[] = [];
  const off = onEvent((e) => events.push(e));
  const call = async (method: string, body?: unknown) => {
    const res = await fetch(`${base}/franchisees/${E}/contact`, { method, headers: { 'content-type': 'application/json', 'x-tenant-id': E }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, text: await res.text() };
  };
  try {
    const p = await call('PATCH', { phone: '+15550100777' });
    assert.equal(p.status, 500);
    assert.deepEqual(JSON.parse(p.text), { error: 'internal' });
    const d = await call('DELETE');
    assert.equal(d.status, 500);
    const row = (await db.query<{ phone: string; contact_updated_at: unknown }>('select phone, contact_updated_at from franchisees where id = $1', [E])).rows[0];
    assert.deepEqual(row, { phone: '+15550100123', contact_updated_at: null });
    assert.equal(events.length, 0);
  } finally {
    off();
    server.close();
    await db.close();
  }
});

