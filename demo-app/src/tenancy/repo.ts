import { withTenant } from '../db.ts';
import type { Db, Tx } from '../db.ts';
import { randomUUID } from 'node:crypto';
import { emit } from '../events.ts';
import type { AppEvent } from '../events.ts';
import type { ContactAddress, ContactInput, FieldError } from './validate.ts';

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

export type CallerKind = 'franchisee' | 'franchisor' | 'portfolio';

/**
 * Read-only lookups for other modules (invoicing). Both run inside the caller's withTenant transaction,
 * so RLS applies: an id outside the tenant's tree reads as null.
 */
export async function getCallerKind(tx: Tx, tenantId: string): Promise<CallerKind | null> {
  const { rows } = await tx.query<{ kind: CallerKind }>(
    `select 'franchisee' as kind from franchisees where id = $1
     union all select 'franchisor' from franchisors where id = $1
     union all select 'portfolio' from portfolios where id = $1`,
    [tenantId],
  );
  return rows[0]?.kind ?? null;
}

export async function getFranchiseeParent(tx: Tx, franchiseeId: string): Promise<string | null> {
  const { rows } = await tx.query<{ franchisor_id: string }>('select franchisor_id from franchisees where id = $1', [
    franchiseeId,
  ]);
  return rows[0]?.franchisor_id ?? null;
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

export interface FranchiseeDetail extends Franchisee {
  contact: { phone: string | null; address: ContactAddress | null; updatedAt: string | null };
}

type DetailRow = FranchiseeRow & {
  phone: string | null;
  address_line1: string | null;
  address_line2: string | null;
  address_city: string | null;
  address_region: string | null;
  address_postal_code: string | null;
  address_country: string | null;
  contact_updated_at: Date | null;
};

const DETAIL_COLS =
  'id, name, franchisor_id, portfolio_id, phone, address_line1, address_line2, address_city, address_region, address_postal_code, address_country, contact_updated_at';
const CONTACT_FIELDS = ['phone', 'address_line1', 'address_line2', 'address_city', 'address_region', 'address_postal_code', 'address_country'];

const toDetail = (r: DetailRow): FranchiseeDetail => ({
  ...toFranchisee(r),
  contact: {
    phone: r.phone,
    address:
      r.address_line1 === null
        ? null
        : {
            line1: r.address_line1,
            line2: r.address_line2,
            city: r.address_city as string,
            region: r.address_region as string,
            postalCode: r.address_postal_code as string,
            country: r.address_country as string,
          },
    updatedAt: r.contact_updated_at ? new Date(r.contact_updated_at).toISOString() : null,
  },
});

/** CHECK violations (23514) map by constraint name to field errors; Postgres DETAIL (which holds the value) is dropped. */
const CHECK_ERRORS: Record<string, FieldError> = {
  franchisees_phone_e164: { field: 'phone', code: 'e164' },
  franchisees_address_complete: { field: 'address.postalCode', code: 'required_with_address' },
  franchisees_country_iso2: { field: 'address.country', code: 'iso_alpha2' },
};

function contactEvent(event: string, tenantId: string, r: DetailRow, fieldsKey: string, fields: string[]): AppEvent {
  return {
    event,
    event_id: randomUUID(),
    occurred_at: new Date().toISOString(),
    franchisor_id: r.franchisor_id,
    franchisee_id: r.id,
    actor_role: tenantId === r.id ? 'franchisee_owner' : 'franchisor',
    schema_version: 1,
    [fieldsKey]: fields,
    has_phone: r.phone !== null,
    has_full_address: [r.address_line1, r.address_city, r.address_region, r.address_postal_code, r.address_country].every((v) => v !== null),
  };
}

export function getFranchisee(db: Db, tenantId: string, id: string): Promise<FranchiseeDetail | null> {
  return withTenant(db, { tenantId }, async (tx) => {
    const { rows } = await tx.query<DetailRow>(`select ${DETAIL_COLS} from franchisees where id = $1`, [id]);
    return rows[0] ? toDetail(rows[0]) : null;
  });
}

/**
 * Select, update and audit insert run in one transaction; the event is emitted only after commit.
 * The update policy filters out-of-tree rows (0 rows → null). An audit insert failure rethrows to the 500.
 */
async function writeContact(
  db: Db,
  tenantId: string,
  id: string,
  values: Record<string, string | null>,
  action: 'set' | 'clear',
): Promise<DetailRow | null> {
  const cols = Object.keys(values);
  return withTenant(db, { tenantId }, async (tx) => {
    const found = await tx.query<FranchiseeRow>('select id, franchisor_id, portfolio_id from franchisees where id = $1', [id]);
    const f = found.rows[0];
    if (!f) return null;
    const set = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
    const { rows } = await tx.query<DetailRow>(
      `update franchisees set ${set}, contact_updated_at = now() where id = $1 returning ${DETAIL_COLS}`,
      [id, ...cols.map((c) => values[c])],
    );
    if (!rows[0]) return null;
    await tx.query(
      'insert into franchisee_contact_audit (franchisee_id, franchisor_id, portfolio_id, actor_tenant_id, action, changed_fields) values ($1, $2, $3, $4, $5, $6)',
      [f.id, f.franchisor_id, f.portfolio_id, tenantId, action, cols],
    );
    return rows[0];
  });
}

export async function updateContact(
  db: Db,
  tenantId: string,
  id: string,
  input: ContactInput,
): Promise<FranchiseeDetail | null | { errors: FieldError[] }> {
  const values: Record<string, string | null> = {};
  if ('phone' in input) values.phone = input.phone ?? null;
  if ('address' in input) {
    const a = input.address;
    values.address_line1 = a?.line1 ?? null;
    values.address_line2 = a?.line2 ?? null;
    values.address_city = a?.city ?? null;
    values.address_region = a?.region ?? null;
    values.address_postal_code = a?.postalCode ?? null;
    values.address_country = a?.country ?? null;
  }
  let row: DetailRow | null;
  try {
    row = await writeContact(db, tenantId, id, values, 'set');
  } catch (e) {
    const err = e as { code?: unknown; constraint?: unknown } | null;
    if (err?.code === '23514' && typeof err.constraint === 'string' && CHECK_ERRORS[err.constraint]) {
      return { errors: [CHECK_ERRORS[err.constraint]] };
    }
    throw e;
  }
  if (!row) return null;
  emit(contactEvent('franchisee.contact_updated', tenantId, row, 'fields_changed', Object.keys(values)));
  return toDetail(row);
}

export async function clearContact(db: Db, tenantId: string, id: string): Promise<boolean> {
  const values = Object.fromEntries(CONTACT_FIELDS.map((c) => [c, null]));
  const row = await writeContact(db, tenantId, id, values, 'clear');
  if (!row) return false;
  emit(contactEvent('franchisee.contact_cleared', tenantId, row, 'fields_cleared', CONTACT_FIELDS));
  return true;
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
