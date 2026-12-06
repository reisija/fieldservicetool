// Imports only types from ../server.ts so there is no runtime import cycle (and no TDZ on `routes`).
import type { Handler } from '../server.ts';
import { createFranchisee, createFranchisor, listFranchisees, listFranchisors } from './repo.ts';
import { checkCreateBody, checkTenant } from './validate.ts';

const notFound = { status: 404, body: { error: 'not_found' } };

export function registerTenancyRoutes(route: (m: string, p: string, h: Handler) => void): void {
  route('GET', '/franchisors', async (ctx) => {
    const t = checkTenant(ctx.tenantId);
    if ('status' in t) return t;
    return { body: await listFranchisors(ctx.db, t.tenantId) };
  });

  route('GET', '/franchisees', async (ctx) => {
    const t = checkTenant(ctx.tenantId);
    if ('status' in t) return t;
    return { body: await listFranchisees(ctx.db, t.tenantId) };
  });

  route('POST', '/franchisors', async (ctx) => {
    const t = checkTenant(ctx.tenantId);
    if ('status' in t) return t;
    const b = checkCreateBody(ctx.body, 'portfolioId');
    if ('status' in b) return b;
    const created = await createFranchisor(ctx.db, t.tenantId, b.parentId, b.name);
    return created ? { status: 201, body: created } : notFound;
  });

  route('POST', '/franchisees', async (ctx) => {
    const t = checkTenant(ctx.tenantId);
    if ('status' in t) return t;
    const b = checkCreateBody(ctx.body, 'franchisorId');
    if ('status' in b) return b;
    const created = await createFranchisee(ctx.db, t.tenantId, b.parentId, b.name);
    return created ? { status: 201, body: created } : notFound;
  });
}
