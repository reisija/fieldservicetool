import { test } from 'node:test';
import assert from 'node:assert/strict';
import { typedParityLines } from '../scripts/parity.ts';

test('parity output is reduced to typed verdicts; expected values never survive (P9)', () => {
  const out = [
    'not ok 2 - fixture R02: mismatch-rounding expected 1299 got 1300',
    '  ---',
    '  error: "Expected values to be strictly equal:\\n\\n1300 !== 1299\\n"',
    '  expected: 1299',
    '# fixture R07: missing-line I2 netCents=-12000',
    'fixture R02: mismatch-rounding',
  ].join('\n');
  const lines = typedParityLines(out);
  assert.deepEqual(lines, ['fixture R02: mismatch-rounding', 'fixture R07: missing-line']);
  assert.ok(!lines.join('\n').match(/1299|12000/));
});
