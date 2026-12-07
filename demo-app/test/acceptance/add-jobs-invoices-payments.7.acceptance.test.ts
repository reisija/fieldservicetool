// Acceptance check (protected after G3, P10/P16). Scenario: Routes listed
// Requested path: demo-app/test/acceptance/add-jobs-invoices-payments.7.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listRoutes } from '../../src/server.ts';

test('listRoutes includes the 11 invoicing routes', () => {
  const routes = listRoutes();
  for (const r of [
    'POST /jobs', 'POST /jobs/:id/complete', 'GET /jobs', 'GET /jobs/:id',
    'POST /invoices', 'POST /invoices/:id/issue', 'POST /invoices/:id/void', 'GET /invoices', 'GET /invoices/:id',
    'POST /payments', 'POST /refunds',
  ]) assert.ok(routes.includes(r), r);
  assert.ok(!routes.includes('GET /invoicing/summary'));
});

