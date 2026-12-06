import { withTenant } from '../db.ts';
import type { Db } from '../db.ts';

export interface Franchisor {
  id: string;
  name: string;
  portfolioId: string;
}
export interface Franchisee {
  id: string;
  name: string;
  franchisorId: string;
  portfolioId: string;
}

type FranchisorRow = { id: string; name: string; portfolio_id: string };
type FranchiseeRow = FranchisorRow & { franchisor_id: string };

const toFranchisor = (r: FranchisorRow): Franchisor => ({ id: r.id, name: r.name, portfolioId: r.portfolio_id });
const toFranchisee = (r: FranchiseeRow): Franchisee => ({
  id: r.id,
  name: r.name,
  franchisorId: r.franchisor_id,
  portfolioId: r.portfolio_id,
});

/**
 * Policy denial (42501) and FK failure (23503) both mean "parent not yours" and map to null, same as
 * an invisible parent. Mapping happens after withTenant returns, so the transaction has rolled back.
 * Every other error is rethrown to the generic 500.
 */
function isDenied(e: unknown): boolean {
  const code = (e as { code?: unknown } | null)?.code;
  return code === '42501' || code === '23503';
}

export function listFranchisors(db: Db, tenantId: string): Promise<Franchisor[]> {
  return withTenant(db, { tenantId }, async (tx) =>
    (await tx.query<FranchisorRow>('select id, name, portfolio_id from franchisors order by created_at, id')).rows.map(
      toFranchisor,
    ),
  );
}

export function listFranchisees(db: Db, tenantId: string): Promise<Franchisee[]> {
  return withTenant(db, { tenantId }, async (tx) =>
    (
      await tx.query<FranchiseeRow>(
        'select id, name, franchisor_id, portfolio_id from franchisees order by created_at, id',
      )
    ).rows.map(toFranchisee),
  );
}

export async function createFranchisor(db: Db, tenantId: string, portfolioId: string, name: string): Promise<Franchisor | null> {
  try {
    return await withTenant(db, { tenantId }, async (tx) => {
      const { rows } = await tx.query<FranchisorRow>(
        'insert into franchisors (portfolio_id, name) select id, $2 from portfolios where id = $1 returning id, name, portfolio_id',
        [portfolioId, name],
      );
      return rows[0] ? toFranchisor(rows[0]) : null;
    });
  } catch (e) {
    if (isDenied(e)) return null;
    throw e;
  }
}

export async function createFranchisee(db: Db, tenantId: string, franchisorId: string, name: string): Promise<Franchisee | null> {
  try {
    return await withTenant(db, { tenantId }, async (tx) => {
      const { rows } = await tx.query<FranchiseeRow>(
        'insert into franchisees (franchisor_id, portfolio_id, name) select id, portfolio_id, $2 from franchisors where id = $1 returning id, name, franchisor_id, portfolio_id',
        [franchisorId, name],
      );
      return rows[0] ? toFranchisee(rows[0]) : null;
    });
  } catch (e) {
    if (isDenied(e)) return null;
    throw e;
  }
}
