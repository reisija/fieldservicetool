// Imports only types from ../server.ts so there is no runtime import cycle (and no TDZ on `routes`).
import type { Handler } from '../server.ts';
import { clearContact, createFranchisee, createFranchisor, getFranchisee, listFranchisees, listFranchisors, updateContact } from './repo.ts';
import { checkContactBody, checkCreateBody, checkTenant, isUuid } from './validate.ts';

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

  route('GET', '/franchisees/:id', async (ctx) => {
    const t = checkTenant(ctx.tenantId);
    if ('status' in t) return t;
    if (!isUuid(ctx.params.id)) return notFound;
    const found = await getFranchisee(ctx.db, t.tenantId, ctx.params.id);
    return found ? { body: found } : notFound;
  });

  // The tree check (location or its franchisor) runs before body validation, so out-of-tree callers
  // get the same 404 for valid and invalid bodies.
  route('PATCH', '/franchisees/:id/contact', async (ctx) => {
    const t = checkTenant(ctx.tenantId);
    if ('status' in t) return t;
    if (!isUuid(ctx.params.id)) return notFound;
    const found = await getFranchisee(ctx.db, t.tenantId, ctx.params.id);
    if (!found || (t.tenantId !== found.id && t.tenantId !== found.franchisorId)) return notFound;
    const b = checkContactBody(ctx.body);
    if ('status' in b) return b;
    const out = await updateContact(ctx.db, t.tenantId, ctx.params.id, b.input);
    if (!out) return notFound;
    return 'errors' in out ? { status: 400, body: out } : { body: out };
  });

  route('DELETE', '/franchisees/:id/contact', async (ctx) => {
    const t = checkTenant(ctx.tenantId);
    if ('status' in t) return t;
    if (!isUuid(ctx.params.id)) return notFound;
    return (await clearContact(ctx.db, t.tenantId, ctx.params.id)) ? { status: 204, body: null } : notFound;
  });
}
