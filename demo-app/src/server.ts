import { readFileSync } from 'node:fs';
import { createServer as httpServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { migrate, openDb } from './db.ts';
import type { Db } from './db.ts';
import { registerInvoicingRoutes } from './invoicing/routes.ts';
import { registerTenancyRoutes } from './tenancy/routes.ts';

export interface Ctx {
  db: Db;
  req: IncomingMessage;
  res: ServerResponse;
  /** Tenant id from the `x-tenant-id` header. PLACEHOLDER for real auth; replace when auth lands. */
  tenantId: string | undefined;
  body: unknown;
  /** Values bound from `:param` path segments; empty for exact routes. */
  params: Record<string, string>;
}
export type HandlerResult = { status?: number; body: unknown; contentType?: string };
export type Handler = (ctx: Ctx) => Promise<HandlerResult> | HandlerResult;

const routes = new Map<string, Handler>();
export function route(method: string, path: string, handler: Handler): void {
  routes.set(`${method.toUpperCase()} ${path}`, handler);
}

const pages = new Map<string, Handler>();
/** Registers an HTML/JS page route. Page routes are kept out of listRoutes(). */
export function page(method: string, path: string, handler: Handler): void {
  pages.set(`${method.toUpperCase()} ${path}`, handler);
}

function matchRoute(method: string, pathname: string): { handler: Handler; params: Record<string, string> } | undefined {
  const exact = routes.get(`${method} ${pathname}`);
  if (exact) return { handler: exact, params: {} };
  const parts = pathname.split('/');
  for (const [key, handler] of routes) {
    const space = key.indexOf(' ');
    if (key.slice(0, space) !== method) continue;
    const pattern = key.slice(space + 1).split('/');
    if (pattern.length !== parts.length || !pattern.some((seg) => seg.startsWith(':'))) continue;
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < pattern.length && ok; i++) {
      if (!pattern[i].startsWith(':')) {
        ok = pattern[i] === parts[i];
      } else if (parts[i] === '') {
        ok = false;
      } else {
        try {
          params[pattern[i].slice(1)] = decodeURIComponent(parts[i]);
        } catch {
          ok = false; // malformed %-escape: treat as no match (404), not 500
        }
      }
    }
    if (ok) return { handler, params };
  }
  return undefined;
}

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) });
  res.end(data);
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  if (chunks.length === 0) return undefined;
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

route('GET', '/health', async ({ db }) => {
  await db.query('select 1');
  return { body: { status: 'ok', db: 'ok' } };
});
registerTenancyRoutes(route);
registerInvoicingRoutes(route);

const readWeb = (name: string) => readFileSync(fileURLToPath(new URL(`./web/${name}`, import.meta.url)), 'utf8');
const indexHtml = readWeb('index.html');
const badgeJs = readWeb('badge.js');
page('GET', '/', () => ({ body: indexHtml, contentType: 'text/html; charset=utf-8' }));
page('GET', '/badge.js', () => ({ body: badgeJs, contentType: 'text/javascript; charset=utf-8' }));
// Locations page files are read per request so the server starts before they exist.
page('GET', '/locations', () => ({ body: readWeb('locations.html'), contentType: 'text/html; charset=utf-8' }));
page('GET', '/locations.js', () => ({ body: readWeb('locations.js'), contentType: 'text/javascript; charset=utf-8' }));
page('GET', '/locations-view.js', () => ({ body: readWeb('locations-view.js'), contentType: 'text/javascript; charset=utf-8' }));

/** Lists JSON API routes (tenant-coverage gate). Page routes are excluded. */
export function listRoutes(): readonly string[] {
  return [...routes.keys()];
}

export function createServer({ db }: { db: Db }): Server {
  return httpServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const pageHandler = pages.get(`${req.method} ${url.pathname}`);
      const match = matchRoute(req.method ?? '', url.pathname) ?? (pageHandler && { handler: pageHandler, params: {} });
      if (!match) return sendJson(res, 404, { error: 'not_found' });
      let body: unknown;
      try {
        body = await readJson(req);
      } catch {
        return sendJson(res, 400, { error: 'invalid_json' });
      }
      const tenantHeader = req.headers['x-tenant-id'];
      const tenantId = typeof tenantHeader === 'string' && tenantHeader ? tenantHeader : undefined;
      const out = await match.handler({ db, req, res, tenantId, body, params: match.params });
      if (out.status === 204) {
        res.writeHead(204);
        return res.end();
      }
      if (out.contentType && typeof out.body === 'string') {
        res.writeHead(out.status ?? 200, { 'content-type': out.contentType, 'content-length': Buffer.byteLength(out.body) });
        res.end(out.body);
        return;
      }
      sendJson(res, out.status ?? 200, out.body);
    } catch (e) {
      // Safe summary only: message/detail/where can carry row values (contact PII).
      const err = (e ?? {}) as { name?: unknown; code?: unknown; constraint?: unknown };
      console.error('request failed', { name: String(err.name ?? 'Error'), code: err.code ?? null, constraint: err.constraint ?? null });
      sendJson(res, 500, { error: 'internal' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const db = await openDb(process.env.DATA_DIR);
  await migrate(db);
  const port = Number(process.env.PORT ?? 4500);
  createServer({ db }).listen(port, () => {
    console.log(`demo-app listening on :${port}`);
  });
}
