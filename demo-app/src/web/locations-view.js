// Same anchored case-insensitive uuid as checkTenant in demo-app/src/tenancy/validate.ts.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isTenantId = (s) => typeof s === 'string' && UUID.test(s);

/** Exactly one row and it is the acting tenant itself. */
export function isSelfFranchisee(rows, id) {
  return rows.length === 1 && rows[0].id === id;
}

/** A row owned by another franchisor, except the franchisee self-row. */
export const isUnsupportedList = (rows, id) =>
  !isSelfFranchisee(rows, id) && rows.some((r) => r.franchisorId !== id);

export const CONTACT_FIELDS = Object.freeze([
  'phone',
  'address.line1',
  'address.line2',
  'address.city',
  'address.region',
  'address.postalCode',
  'address.country',
]);

const MESSAGES = {
  required: 'Enter a phone number or an address.',
  e164: 'Enter the phone in international format, like +15555550123.',
  required_with_address: 'This field is required when you enter an address.',
  too_long: 'Postal code must be 16 characters or fewer.',
  iso_alpha2: 'Use a 2-letter country code, like US.',
};

export const fieldErrorMessage = (code) =>
  Object.hasOwn(MESSAGES, code) ? MESSAGES[code] : "This value isn't valid.";

/** A9 `[{field, code}]` → `{byField: {[field]: message}, formLevel: string[]}`. */
export function splitFieldErrors(errors, fields) {
  const byField = {};
  const formLevel = [];
  for (const { field, code } of errors) {
    const msg = fieldErrorMessage(code);
    if (fields.includes(field)) byField[field] = msg;
    else formLevel.push(msg);
  }
  return { byField, formLevel };
}
