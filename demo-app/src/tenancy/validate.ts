const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Invalid = { status: 400; body: { error: string } };
const invalidBody: Invalid = { status: 400, body: { error: 'invalid_body' } };

/** Missing or empty → tenant_required; anything not an anchored uuid (incl. a joined duplicate header) → tenant_invalid. */
export function checkTenant(tenantId: string | undefined): Invalid | { tenantId: string } {
  if (!tenantId) return { status: 400, body: { error: 'tenant_required' } };
  if (!UUID.test(tenantId)) return { status: 400, body: { error: 'tenant_invalid' } };
  return { tenantId };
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
