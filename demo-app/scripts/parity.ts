/** P9: reduce parity output to `fixture <id>: <typed verdict>` tokens. Nothing else on the line is kept. */
export function typedParityLines(output: string): string[] {
  const re = /fixture (R\d+): (mismatch-rounding|mismatch-sign|missing-line|extra-line|mismatch-[a-z]+)\b/g;
  return [...new Set([...output.matchAll(re)].map((m) => `fixture ${m[1]}: ${m[2]}`))];
}
