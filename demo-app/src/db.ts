import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export type Db = PGlite;
export type Tx = Parameters<Parameters<PGlite['transaction']>[0]>[0];
export interface TenantCtx {
  tenantId: string;
  role?: string;
}

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

// Keep a referenced handle while PGlite starts: without one, startup under node --test hung 4-7/8 runs (A8).
export async function openDb(dataDir?: string): Promise<Db> {
  const keepAlive = setInterval(() => {}, 1000);
  try {
    const db = dataDir ? new PGlite(dataDir) : new PGlite();
    await db.waitReady;
    return db;
  } finally {
    clearInterval(keepAlive);
  }
}

export async function migrate(db: Db, dir: string = MIGRATIONS_DIR): Promise<string[]> {
  await db.exec(
    'create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())',
  );
  const done = new Set(
    (await db.query<{ name: string }>('select name from schema_migrations')).rows.map((r) => r.name),
  );
  const files = readdirSync(dir)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f) && !f.endsWith('.down.sql'))
    .sort();
  const applied: string[] = [];
  for (const f of files) {
    if (done.has(f)) continue;
    await db.transaction(async (tx) => {
      await tx.exec(readFileSync(join(dir, f), 'utf8'));
      await tx.query('insert into schema_migrations (name) values ($1)', [f]);
    });
    applied.push(f);
  }
  return applied;
}

/** Revert one applied migration: run <name>.down.sql and forget <name>.sql, in one transaction. */
export async function migrateDown(db: Db, name: string, dir: string = MIGRATIONS_DIR): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.exec(readFileSync(join(dir, `${name}.down.sql`), 'utf8'));
    await tx.query('delete from schema_migrations where name = $1', [`${name}.sql`]);
  });
}

/**
 * Run fn inside a transaction as the non-superuser `app` role with the tenant context set.
 * The default connection user is a superuser and BYPASSES RLS, so tenant queries must never
 * run outside this function. set_config(..., true) is transaction-local and takes bind params.
 */
export async function withTenant<T>(db: Db, ctx: TenantCtx, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (!ctx.tenantId) throw new Error('tenantId required');
  return db.transaction(async (tx) => {
    await tx.exec('set local role app');
    await tx.query("select set_config('app.tenant_id', $1, true)", [ctx.tenantId]);
    if (ctx.role !== undefined) await tx.query("select set_config('app.role', $1, true)", [ctx.role]);
    return fn(tx);
  });
}
