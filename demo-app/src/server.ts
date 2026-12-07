import { readFileSync } from 'node:fs';
import { createServer as httpServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { migrate, openDb } from './db.ts';
import type { Db } from './db.ts';
import { registerTenancyRoutes } from './tenancy/routes.ts';

export interface Ctx {
  db: Db;
  req: IncomingMessage;
  res: ServerResponse;
  /** Tenant id from the `x-tenant-id` header. PLACEHOLDER for real auth; replace when auth lands. */
  tenantId: string | undefined;
  body: unknown;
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

const readWeb = (name: string) => readFileSync(fileURLToPath(new URL(`./web/${name}`, import.meta.url)), 'utf8');
const indexHtml = readWeb('index.html');
const badgeJs = readWeb('badge.js');
page('GET', '/', () => ({ body: indexHtml, contentType: 'text/html; charset=utf-8' }));
page('GET', '/badge.js', () => ({ body: badgeJs, contentType: 'text/javascript; charset=utf-8' }));

/** Lists JSON API routes (tenant-coverage gate). Page routes are excluded. */
export function listRoutes(): readonly string[] {
  return [...routes.keys()];
}

export function createServer({ db }: { db: Db }): Server {
  return httpServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const key = `${req.method} ${url.pathname}`;
      const handler = routes.get(key) ?? pages.get(key);
      if (!handler) return sendJson(res, 404, { error: 'not_found' });
      let body: unknown;
      try {
        body = await readJson(req);
      } catch {
        return sendJson(res, 400, { error: 'invalid_json' });
      }
      const tenantHeader = req.headers['x-tenant-id'];
      const tenantId = typeof tenantHeader === 'string' && tenantHeader ? tenantHeader : undefined;
      const out = await handler({ db, req, res, tenantId, body });
      if (out.contentType && typeof out.body === 'string') {
        res.writeHead(out.status ?? 200, { 'content-type': out.contentType, 'content-length': Buffer.byteLength(out.body) });
        res.end(out.body);
        return;
      }
      sendJson(res, out.status ?? 200, out.body);
    } catch (e) {
      console.error(e);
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
