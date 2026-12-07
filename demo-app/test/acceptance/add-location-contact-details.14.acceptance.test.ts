// Acceptance check (protected after G3, P10/P16). Scenario: Captured logs contain no contact values
// Requested path: demo-app/test/acceptance/add-location-contact-details.14.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('stdout and stderr carry no phone or address on success and failure paths', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, A, C, E] = [u(), u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $3, $4), ($2, $3, $4)', [A, C, P, 'f']);
  await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [E, A, P, 'e']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, tenant: string, body?: unknown) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-tenant-id': tenant }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, text: await res.text() };
  };
  const captured: string[] = [];
  const ow = process.stdout.write.bind(process.stdout);
  const ew = process.stderr.write.bind(process.stderr);
  process.stdout.write = ((c: unknown, ...r: unknown[]) => { captured.push(String(c)); return ow(c as string, ...(r as [])); }) as typeof process.stdout.write;
  process.stderr.write = ((c: unknown, ...r: unknown[]) => { captured.push(String(c)); return ew(c as string, ...(r as [])); }) as typeof process.stderr.write;
  const bodies: string[] = [];
  try {
    const addr = { line1: 'ZZTEST STREET', line2: null, city: 'Plano', region: 'TX', postalCode: '75024', country: 'US' };
    const ok = await call('PATCH', `/franchisees/${E}/contact`, E, { phone: '+15550100777', address: addr });
    assert.equal(ok.status, 200);
    const bad = await call('PATCH', `/franchisees/${E}/contact`, E, { phone: '+1555BADNUM', address: { line1: 'ZZTEST STREET', city: 'Plano' } });
    assert.equal(bad.status, 400);
    bodies.push(bad.text);
    const foreign = await call('PATCH', `/franchisees/${E}/contact`, C, { phone: '+15550100777', address: addr });
    assert.equal(foreign.status, 404);
    bodies.push(foreign.text);
    assert.equal((await call('DELETE', `/franchisees/${E}/contact`, A)).status, 204);
  } finally {
    process.stdout.write = ow;
    process.stderr.write = ew;
    server.close();
    await db.close();
  }
  const logs = captured.join('');
  for (const s of ['+15550100777', 'ZZTEST STREET', '+1555BADNUM']) {
    assert.ok(!logs.includes(s), `log contains ${s}`);
    for (const b of bodies) assert.ok(!b.includes(s), `error body contains ${s}`);
  }
});

