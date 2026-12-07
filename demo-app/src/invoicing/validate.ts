const ITEM_CODE = /^[A-Z0-9_-]{1,32}$/;
const CLIENT_KEY = /^[A-Za-z0-9_-]{8,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Caps keep the largest invoice total at 100 × 10000 × 1e8 = 1e14 cents, below 2^53 (M8).
const MAX_CENTS = 100_000_000_000_000;

type Invalid = { status: 400; body: { error: 'invalid_body' } };
const invalid: Invalid = { status: 400, body: { error: 'invalid_body' } };

export interface LineInput {
  itemCode: string;
  quantity: number;
  unitCents: number;
}

const isObj = (b: unknown): b is Record<string, unknown> => typeof b === 'object' && b !== null && !Array.isArray(b);
/** Exactly these keys, no others (whitelist). */
const hasKeys = (b: Record<string, unknown>, keys: string[]) =>
  Object.keys(b).length === keys.length && keys.every((k) => k in b);
const intIn = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const isId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
const isKey = (v: unknown): v is string => typeof v === 'string' && CLIENT_KEY.test(v);

/** POST /jobs takes no fields: an empty object or no body. */
export function checkEmptyBody(b: unknown): Invalid | { ok: true } {
  return b === undefined || (isObj(b) && Object.keys(b).length === 0) ? { ok: true } : invalid;
}

function checkLine(l: unknown): l is LineInput {
  return (
    isObj(l) &&
    hasKeys(l, ['itemCode', 'quantity', 'unitCents']) &&
    typeof l.itemCode === 'string' &&
    ITEM_CODE.test(l.itemCode) &&
    intIn(l.quantity, 1, 10000) &&
    intIn(l.unitCents, 0, 100_000_000)
  );
}

export function checkInvoiceBody(b: unknown): Invalid | { jobId: string; lines: LineInput[] } {
  if (!isObj(b) || !hasKeys(b, ['jobId', 'lines']) || !isId(b.jobId)) return invalid;
  const lines = b.lines;
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > 100 || !lines.every(checkLine)) return invalid;
  return { jobId: b.jobId, lines: lines.map((l) => ({ itemCode: l.itemCode, quantity: l.quantity, unitCents: l.unitCents })) };
}

export function checkPaymentBody(b: unknown): Invalid | { invoiceId: string; amountCents: number; clientKey: string } {
  if (!isObj(b) || !hasKeys(b, ['invoiceId', 'amountCents', 'clientKey'])) return invalid;
  if (!isId(b.invoiceId) || !intIn(b.amountCents, 1, MAX_CENTS) || !isKey(b.clientKey)) return invalid;
  return { invoiceId: b.invoiceId, amountCents: b.amountCents, clientKey: b.clientKey };
}

export function checkRefundBody(b: unknown): Invalid | { paymentId: string; amountCents: number; clientKey: string } {
  if (!isObj(b) || !hasKeys(b, ['paymentId', 'amountCents', 'clientKey'])) return invalid;
  if (!isId(b.paymentId) || !intIn(b.amountCents, 1, MAX_CENTS) || !isKey(b.clientKey)) return invalid;
  return { paymentId: b.paymentId, amountCents: b.amountCents, clientKey: b.clientKey };
}
