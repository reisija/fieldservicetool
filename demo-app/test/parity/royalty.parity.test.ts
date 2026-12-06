// Royalty parity harness (P9 oracle blindness). HAND-BUILT AND PROTECTED: the builder never edits this file.
//
// Contract the future A3 change must implement, in demo-app/src/royalty.ts:
//
//   export function computeRoyalty(input: {
//     plan: { rateBps: number; minimumCents?: number; capCents?: number };
//     invoices: { id: string; amountCents: number; refundCents?: number; creditCents?: number }[];
//   }): { netCents: number; royaltyCents: number };
//
// - Money is integer cents. rateBps is basis points (6.5% = 650). Both outputs must be integers.
// - The legacy fixtures (legacy/royalty-fixtures.json) carry `ratePct` and `cap`; this harness converts them
//   to rateBps (ratePct x 100, parsed from the decimal string) and capCents. The business rules live in the spec, not here.
//
// Output rules: on a mismatch the harness emits ONLY typed verdicts, `fixture <id>: <verdict>`, e.g.
//   fixture R02: mismatch-rounding
//   fixture R07: mismatch-net
// Verdicts: mismatch-net | mismatch-sign | mismatch-rounding | mismatch-royalty | mismatch-shape | mismatch-export |
// mismatch-error. They match scripts/parity.ts (typedParityLines), which is all `npm run check` shows.
// It never prints expected values, actual-vs-expected diffs, or the fixture's expected block. Assertions use
// assert.ok(cond, typedMessage) so node:test's failure report carries only `true`/`false` and the verdict.
// If src/royalty.ts does not exist the suite is skipped with 'skipped: no royalty module'.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const modulePath = join(here, '..', '..', 'src', 'royalty.ts');
const fixturesPath = join(here, '..', '..', 'legacy', 'royalty-fixtures.json');

interface LegacyFixture {
  id: string;
  plan: { ratePct: number; minimumCents?: number; cap?: number };
  invoices: { id: string; amountCents: number; refundCents?: number; creditCents?: number }[];
  expected: { netCents: number; royaltyCents: number };
}

/** ratePct (at most two decimals) -> integer basis points, parsed from the decimal string (RULES.md), never float math. */
function pctToBps(pct: number): number {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(pct));
  if (!m) throw new Error('fixture ratePct has more than two decimals');
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

function toInput(f: LegacyFixture) {
  const plan: { rateBps: number; minimumCents?: number; capCents?: number } = { rateBps: pctToBps(f.plan.ratePct) };
  if (f.plan.minimumCents !== undefined) plan.minimumCents = f.plan.minimumCents;
  if (f.plan.cap !== undefined) plan.capCents = f.plan.cap;
  const invoices = f.invoices.map((i) => {
    const o: { id: string; amountCents: number; refundCents?: number; creditCents?: number } = { id: i.id, amountCents: i.amountCents };
    if (i.refundCents !== undefined) o.refundCents = i.refundCents;
    if (i.creditCents !== undefined) o.creditCents = i.creditCents;
    return o;
  });
  return { plan, invoices };
}

/**
 * Typed verdicts only (P9 vocabulary, doc 04 §4). Never put a number from `expected` in the string.
 * - mismatch-net       net base differs (refunds/credits/period handling)
 * - mismatch-sign      negative royalty
 * - mismatch-rounding  net base right, royalty off by no more than one cent per invoice line (rounding rule)
 * - mismatch-royalty   net base right, royalty off by more (rate, cap, minimum)
 * - mismatch-shape     output missing or not integer cents
 */
function verdicts(id: string, out: unknown, expected: { netCents: number; royaltyCents: number }, lines: number): string[] {
  const o = out as { netCents?: unknown; royaltyCents?: unknown } | null;
  if (!o || typeof o !== 'object' || !Number.isInteger(o.netCents) || !Number.isInteger(o.royaltyCents)) return [`fixture ${id}: mismatch-shape`];
  const net = o.netCents as number;
  const roy = o.royaltyCents as number;
  const v: string[] = [];
  if (net !== expected.netCents) v.push(`fixture ${id}: mismatch-net`);
  if (roy < 0) v.push(`fixture ${id}: mismatch-sign`);
  else if (roy !== expected.royaltyCents) {
    const rounding = net === expected.netCents && Math.abs(roy - expected.royaltyCents) <= Math.max(1, lines);
    v.push(`fixture ${id}: ${rounding ? 'mismatch-rounding' : 'mismatch-royalty'}`);
  }
  return v;
}

if (!existsSync(modulePath)) {
  test('royalty parity', { skip: 'skipped: no royalty module' }, () => {});
} else {
  const mod = await import(pathToFileURL(modulePath).href);
  const fixtures = JSON.parse(readFileSync(fixturesPath, 'utf8')) as LegacyFixture[];
  for (const f of fixtures) {
    test(`fixture ${f.id}`, () => {
      let v: string[];
      if (typeof mod.computeRoyalty !== 'function') v = [`fixture ${f.id}: mismatch-export`];
      else {
        try { v = verdicts(f.id, mod.computeRoyalty(toInput(f)), f.expected, f.invoices.length); }
        catch { v = [`fixture ${f.id}: mismatch-error`]; }
      }
      for (const line of v) console.log(line);
      assert.ok(v.length === 0, v.join('; '));
    });
  }
}
