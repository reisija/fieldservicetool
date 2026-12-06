// Acceptance check (protected after G3, P10/P16). Scenario: Invalid phone error does not echo input
// Requested path: demo-app/test/acceptance/add-location-contact-details.11.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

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

test('400 names field and code only; nothing in stdout/stderr', async () => {
  const s = await setup();
  const out: string[] = [];
  const ow = process.stdout.write.bind(process.stdout);
  const ew = process.stderr.write.bind(process.stderr);
  process.stdout.write = ((c: unknown) => { out.push(String(c)); return true; }) as typeof process.stdout.write;
  process.stderr.write = ((c: unknown) => { out.push(String(c)); return true; }) as typeof process.stderr.write;
  let r;
  try {
    r = await s.call('PATCH', `/franchisees/${s.F}/contact`, s.F, { phone: '+1555BADNUM', address: { line1: 'ZZTEST STREET', city: 'Plano', region: 'TX', postalCode: '75024', country: 'US' } });
  } finally {
    process.stdout.write = ow; process.stderr.write = ew;
    await s.close();
  }
  assert.equal(r.status, 400);
  assert.deepEqual(r.json, { errors: [{ field: 'phone', code: 'e164' }] });
  for (const v of ['+1555BADNUM', '1555BADNUM', 'ZZTEST STREET']) {
    assert.ok(!r.text.includes(v));
    assert.ok(!out.join('').includes(v));
  }
});

