const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Invalid = { status: 400; body: { error: string } };
const invalidBody: Invalid = { status: 400, body: { error: 'invalid_body' } };

/** Missing or empty → tenant_required; anything not an anchored uuid (incl. a joined duplicate header) → tenant_invalid. */
export function checkTenant(tenantId: string | undefined): Invalid | { tenantId: string } {
  if (!tenantId) return { status: 400, body: { error: 'tenant_required' } };
  if (!UUID.test(tenantId)) return { status: 400, body: { error: 'tenant_invalid' } };
  return { tenantId };
}

export const isUuid = (s: string): boolean => UUID.test(s);

export type FieldError = { field: string; code: string };
export type ContactAddress = { line1: string; line2: string | null; city: string; region: string; postalCode: string; country: string };
export type ContactInput = { phone?: string | null; address?: ContactAddress | null };
export type InvalidContact = { status: 400; body: { errors: FieldError[] } };

const E164 = /^\+[1-9][0-9]{1,14}$/;
const ISO2 = /^[A-Z]{2}$/;
const REQUIRED = ['line1', 'city', 'region', 'postalCode', 'country'] as const;

/** Reads only `phone` and `address`. Errors name field and code only, never the submitted value. */
export function checkContactBody(body: unknown): InvalidContact | { input: ContactInput } {
  const fail = (errors: FieldError[]): InvalidContact => ({ status: 400, body: { errors } });
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return fail([{ field: 'contact', code: 'required' }]);
  const b = body as Record<string, unknown>;
  const hasPhone = 'phone' in b;
  const hasAddress = 'address' in b;
  if (!hasPhone && !hasAddress) return fail([{ field: 'contact', code: 'required' }]);
  const errors: FieldError[] = [];
  const input: ContactInput = {};
  if (hasPhone) {
    if (b.phone === null) input.phone = null;
    else if (typeof b.phone === 'string' && E164.test(b.phone)) input.phone = b.phone;
    else errors.push({ field: 'phone', code: 'e164' });
  }
  if (hasAddress) {
    if (b.address === null) {
      input.address = null;
    } else if (typeof b.address !== 'object' || Array.isArray(b.address)) {
      for (const k of REQUIRED) errors.push({ field: `address.${k}`, code: 'required_with_address' });
    } else {
      const a = b.address as Record<string, unknown>;
      const v: Record<string, string> = {};
      for (const k of REQUIRED) {
        const s = typeof a[k] === 'string' ? (a[k] as string).trim() : '';
        if (s === '') {
          errors.push({ field: `address.${k}`, code: 'required_with_address' });
          continue;
        }
        if (k === 'postalCode') {
          v[k] = s.toUpperCase();
          if (v[k].length > 16) errors.push({ field: 'address.postalCode', code: 'too_long' });
        } else if (k === 'country') {
          v[k] = s.toUpperCase();
          if (!ISO2.test(v[k])) errors.push({ field: 'address.country', code: 'iso_alpha2' });
        } else {
          v[k] = s;
        }
      }
      const line2 = typeof a.line2 === 'string' && a.line2.trim() !== '' ? a.line2.trim() : null;
      input.address = { line1: v.line1, line2, city: v.city, region: v.region, postalCode: v.postalCode, country: v.country };
    }
  }
  return errors.length ? fail(errors) : { input };
}

/** Body must be exactly `{ name: non-empty string, [parentKey]: uuid }`; the key whitelist runs first. */
export function checkCreateBody(body: unknown, parentKey: 'portfolioId' | 'franchisorId'): Invalid | { name: string; parentId: string } {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return invalidBody;
  const keys = Object.keys(body);
  if (keys.length !== 2 || !keys.includes('name') || !keys.includes(parentKey)) return invalidBody;
  const { name, [parentKey]: parentId } = body as Record<string, unknown>;
  if (typeof name !== 'string' || name === '') return invalidBody;
  if (typeof parentId !== 'string' || !UUID.test(parentId)) return invalidBody;
  return { name, parentId };
}
