// Acceptance check (protected after G3, P10/P16). Scenario: listRoutes lists only JSON API routes
// Requested path: demo-app/test/acceptance/add-app-shell-page.6.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listRoutes } from '../../src/server.ts';

test('listRoutes excludes page routes', () => {
  const routes = listRoutes();
  assert.ok(routes.includes('GET /health'));
  assert.ok(!routes.includes('GET /'));
  assert.ok(!routes.includes('GET /badge.js'));
});

