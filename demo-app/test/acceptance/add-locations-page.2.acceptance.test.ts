// Acceptance check (protected after G3, P10/P16). Scenario: Locations page routes are not JSON API routes
// Requested path: demo-app/test/acceptance/add-locations-page.2.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listRoutes } from '../../src/server.ts';

test('locations page routes are not JSON API routes', () => {
  const routes = listRoutes();
  assert.ok(routes.includes('GET /health'));
  for (const r of ['GET /locations', 'GET /locations.js', 'GET /locations-view.js']) assert.ok(!routes.includes(r), r);
});

